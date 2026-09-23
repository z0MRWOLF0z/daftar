"use server";

import { getTeacherSession } from "@/lib/auth/teacher-session";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getSessionView, listStudentsByClass, getRecordsForSession } from "@/lib/db/queries";
import { todayISODate } from "@/lib/time";
import type { AttendanceStatus, StudentRow } from "@/lib/db/types";
import type { SessionView } from "@/lib/db/queries";

export interface SessionScreenData {
  mode: "teacher" | "admin";
  view: SessionView;
  roster: { student: Pick<StudentRow, "id" | "last_name" | "first_name" | "matricule" | "group_label">; status: AttendanceStatus | null }[];
  editable: boolean;
  sameDay: boolean;
  submitted: boolean;
  ownerName: string;
}

export async function getSessionScreen(sessionId: string): Promise<SessionScreenData> {
  const [teacher, admin] = await Promise.all([
    getTeacherSession().catch(() => null),
    getAdminSession().catch(() => null),
  ]);
  if (!teacher && !admin) throw new Error("SESSION_REQUIRED");

  const view = await getSessionView(sessionId);
  if (!view) throw new Error("Séance introuvable.");

  let mode: "teacher" | "admin" = "admin";
  if (admin) {
    mode = "admin";
  } else if (teacher) {
    if (view.teacher_id !== teacher.sub) {
      throw new Error("Cette séance ne vous appartient pas.");
    }
    mode = "teacher";
  }

  const students = await listStudentsByClass(view.class_id, true);
  const roster: SessionScreenData["roster"] = (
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

  const today = todayISODate();
  const submitted = view.status === "soumise" || view.status === "modifiee_admin";
  const sameDay = view.date === today;

  let editable: boolean;
  if (mode === "admin") {
    editable = true;
  } else {
    editable = sameDay && view.status !== "modifiee_admin";
  }

  return {
    mode,
    view,
    roster,
    editable,
    sameDay,
    submitted,
    ownerName: view.teacher_full_name ?? "—",
  };
}