"use server";

import { z } from "zod";
import {
  getRecordsForSession,
  getSessionView,
  insertAudit,
  setSessionAdminModified,
  setSessionSubmitted,
  updateStudent,
  upsertRecords,
} from "@/lib/db/queries";
import type { AttendanceStatus, AttendanceSessionRow, StudentRow } from "@/lib/db/types";
import { STATUS_LABELS } from "@/lib/attendance-status";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { getAdminSession } from "@/lib/auth/admin-session";
import { listStudentsByClass } from "@/lib/db/queries";
import { todayISODate } from "@/lib/time";
import type { SessionView } from "@/lib/db/queries";

const schema = z.object({
  sessionId: z.string().uuid(),
  statuses: z.record(z.string(), z.enum(["present", "absent", "retard", "absent_justifie"]).nullable()),
  submit: z.boolean().default(false),
  confirmUnmarked: z.boolean().default(false),
});

export interface SaveResult {
  ok: boolean;
  code?: string;
  message?: string;
  status?: string;
  submittedAt?: string | null;
  unmarkedCount?: number;
}

export interface LoadedSession {
  view: SessionView;
  roster: { student: Pick<StudentRow, "id" | "last_name" | "first_name" | "matricule" | "group_label">; status: AttendanceStatus | null }[];
  sessionRecord: AttendanceSessionRow | null;
}

async function loadSessionWithRoster(sessionId: string): Promise<LoadedSession> {
  const view = await getSessionView(sessionId);
  if (!view) throw new Error("Séance introuvable.");

  // Effectif autorisé : classe entière, ou demi-groupe si l'entrée précise un groupe.
  const students = await listStudentsByClass(view.class_id, true);
  const roster = (
    view.group_label ? students.filter((s) => s.group_label === view.group_label) : students
  ).map((s) => ({
    student: {
      id: s.id,
      last_name: s.last_name,
      first_name: s.first_name,
      matricule: s.matricule,
      group_label: s.group_label,
    },
    status: null as AttendanceStatus | null,
  }));

  const records = await getRecordsForSession(sessionId);
  const byStudent = new Map(records.map((r) => [r.student_id, r]));
  for (const item of roster) {
    const rec = byStudent.get(item.student.id);
    if (rec) item.status = rec.status as AttendanceStatus;
  }

  // La table attendance_sessions brute sert à vérifier l'état réel.
  const sessionRecord = await findSessionRaw(sessionId);

  return { view, roster, sessionRecord };
}

async function findSessionRaw(id: string): Promise<AttendanceSessionRow | null> {
  const { getDb } = await import("@/lib/db/client");
  const res = await getDb().from("attendance_sessions").select("*").eq("id", id).maybeSingle();
  if (res.error) throw new Error(`séance ${id} : ${res.error.message}`);
  return (res.data as AttendanceSessionRow | null) ?? null;
}

export async function saveAttendance(raw: z.infer<typeof schema>): Promise<SaveResult> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: "INVALID", message: "Données invalides." };
  }
  const { sessionId, statuses, submit, confirmUnmarked } = parsed.data;

  const [teacherSession, adminSession] = await Promise.all([
    getTeacherSession().catch(() => null),
    getAdminSession().catch(() => null),
  ]);
  const actor = teacherSession ?? adminSession;
  if (!actor) return { ok: false, code: "AUTH", message: "Votre session a expiré. Reconnectez-vous." };

  const isAdmin = Boolean(adminSession);
  const { view, roster, sessionRecord } = await loadSessionWithRoster(sessionId);
  if (!sessionRecord) return { ok: false, code: "NOT_FOUND", message: "Séance introuvable." };

  // --- Autorisations -----------------------------------------------------
  if (!isAdmin && actor.sub !== view.teacher_id) {
    return { ok: false, code: "FORBIDDEN", message: "Cette séance ne vous appartient pas." };
  }

  const today = todayISODate();
  const sessionWasSubmitted = sessionRecord.status === "soumise" || sessionRecord.status === "modifiee_admin";

  if (!isAdmin) {
    if (view.date !== today) {
      return {
        ok: false,
        code: "EXPIRED",
        message: "Seule l'administration peut modifier une séance après le jour même.",
      };
    }
    if (sessionRecord.status === "modifiee_admin") {
      return {
        ok: false,
        code: "ADMIN_LOCKED",
        message: "Cette séance a été modifiée par l'administration. Contactez l'administration.",
      };
    }
  }

  // --- Application des statuts -------------------------------------------
  const rosterIds = new Set(roster.map((r) => r.student.id));
  const rows: { session_id: string; student_id: string; status: string; note: string | null }[] = [];
  let unmarkedCount = 0;

  for (const item of roster) {
    const rawStatus = statuses[item.student.id];
    const status: AttendanceStatus | null =
      rawStatus === undefined || rawStatus === null ? null : rawStatus;
    if (!status) {
      if (submit && confirmUnmarked) {
        rows.push({ session_id: sessionId, student_id: item.student.id, status: "absent", note: null });
      } else if (item.status) {
        // Conserver l'existant sans interaction.
        rows.push({ session_id: sessionId, student_id: item.student.id, status: item.status, note: null });
      } else {
        unmarkedCount += 1;
      }
    } else {
      rows.push({ session_id: sessionId, student_id: item.student.id, status, note: null });
    }
  }

  // Validation explicite avant soumission avec des élèves non marqués.
  if (submit && unmarkedCount > 0 && !confirmUnmarked) {
    return { ok: false, code: "UNMARKED", unmarkedCount, message: "Certains élèves ne sont pas marqués." };
  }

  await upsertRecords(rows);

  // --- Soumission ----------------------------------------------------------
  let finalStatus = sessionRecord.status;
  let submittedAt: string | null = sessionRecord.submitted_at;

  if (submit) {
    const missing = rosterIds.size - new Set(rows.map((r) => r.student_id)).size;
    if (missing > 0 && !confirmUnmarked) {
      return { ok: false, code: "UNMARKED", unmarkedCount: missing, message: "Certains élèves ne sont pas marqués." };
    }
    submittedAt = new Date().toISOString();
    await setSessionSubmitted(sessionId, view.teacher_id, submittedAt);
    finalStatus = "soumise";
  }

  // --- Traçabilité pour la modification des séances déjà soumises ---------
  if (isAdmin && sessionWasSubmitted) {
    await setSessionAdminModified(sessionId);
    await insertAudit({
      actor_type: "admin",
      actor_id: adminSession!.sub,
      action: "modification_seance",
      target_table: "attendance_sessions",
      target_id: sessionId,
      detail: { previousStatus: sessionRecord.status, date: view.date, classId: view.class_id },
    });
    finalStatus = "modifiee_admin";
  }

  return {
    ok: true,
    code: "OK",
    status: finalStatus,
    submittedAt,
    unmarkedCount: submit ? 0 : unmarkedCount,
  };
}

/** Désactive un élève (prévient toute utilisation ultérieure). */
export async function deactivateStudent(studentId: string) {
  const adminSession = await getAdminSession();
  if (!adminSession) throw new Error("SESSION_REQUIRED");
  await updateStudent(studentId, { is_active: false });
}