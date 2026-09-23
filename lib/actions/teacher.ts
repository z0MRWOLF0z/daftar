"use server";

import { loadScheduleInput, computeCurrentSession } from "@/lib/schedule/load";
import { resolveEntryToSession } from "@/lib/schedule/session-resolver";
import type { ResolvedEntry } from "@/lib/schedule/current-session";
import { requireTeacher } from "@/lib/auth/teacher-session";
import { listSessionViewsForTeacher, listTimetableEntries, getCurrentYear } from "@/lib/db/queries";
import { getTeacher } from "@/lib/db/queries";
import { zonedNow, todayISODate, weekdayToFR } from "@/lib/time";

export interface DashboardRosterItem {
  studentId: string;
  fullName: string;
  matricule: string | null;
  status: string | null;
  groupLabel: string | null;
}

export interface DashboardSession {
  entryId: string | null;
  sessionId: string;
  sessionStatus: string;
  statusLabel: string | null;
  finalized: boolean;
  className: string;
  subjectName: string;
  room: string | null;
  slotLabel: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  groupLabel: string | null;
  roster: DashboardRosterItem[];
}

export type DashboardView =
  | { ok: false; message: string }
  | {
      ok: true;
      teacherName: string;
      timeLabel: string;
      dateLabel: string;
      dayName: string;
      result: ReturnType<typeof computeCurrentSession>;
      sessions: DashboardSession[];
    };

export async function getDashboardView(): Promise<DashboardView> {
  const session = await requireTeacher();
  const teacher = await getTeacher(session.sub);

  const loaded = await loadScheduleInput(session.sub);
  if (!loaded.ok) {
    if (loaded.failure === "no-config") {
      return {
        ok: false,
        message:
          "L'application n'est pas encore configurée. Contactez l'administration pour débloquer l'année scolaire, la grille des séances et les jours ouvrés.",
      };
    }
    return { ok: false, message: "La configuration de l'année scolaire est incomplète." };
  }

  const result = computeCurrentSession(loaded.input!);
  const sessions: DashboardSession[] = [];

  if (result.kind === "current") {
    for (const entry of result.entries) {
      try {
        const resolution = await resolveEntryToSession(entry, loaded.input!.now.date);
        const view = await loadSessionView(resolution.session.id);
        sessions.push({
          entryId: entry.entryId,
          sessionId: resolution.session.id,
          sessionStatus: resolution.session.status,
          statusLabel: null,
          finalized: resolution.session.status !== "ouverte",
          className: view?.class_name ?? entry.className ?? "—",
          subjectName: view?.subject_name ?? entry.subjectName ?? "—",
          room: view?.room ?? entry.room,
          slotLabel: view?.slot_label ?? entry.slotLabel ?? null,
          slotStart: view?.slot_start_time ?? null,
          slotEnd: view?.slot_end_time ?? null,
          groupLabel: view?.group_label ?? entry.groupLabel ?? null,
          roster: resolution.roster.map((r) => ({
            studentId: r.studentId,
            fullName: r.fullName,
            matricule: r.matricule,
            status: r.record?.status ?? null,
            groupLabel: r.groupLabel,
          })),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur lors de l'ouverture de la séance.";
        sessions.push({
          entryId: entry.entryId,
          sessionId: "",
          sessionStatus: "erreur",
          statusLabel: null,
          finalized: false,
          className: entry.className ?? "—",
          subjectName: entry.subjectName ?? "—",
          room: entry.room,
          slotLabel: entry.slotLabel ?? null,
          slotStart: null,
          slotEnd: null,
          groupLabel: entry.groupLabel ?? null,
          roster: [],
        });
      }
    }
  }

  const now = zonedNow();
  return {
    ok: true,
    teacherName: teacher?.full_name ?? session.name,
    timeLabel: now.toFormat("HH:mm"),
    dateLabel: now.setLocale("fr-FR").toFormat("d MMMM yyyy"),
    dayName: weekdayToFR(now.weekday),
    result,
    sessions,
  };
}

async function loadSessionView(id: string) {
  const { getSessionView } = await import("@/lib/db/queries");
  return getSessionView(id);
}

export async function openSessionFromEntry(entryId: string, date?: string): Promise<{ ok: boolean; sessionId?: string; message?: string }> {
  const session = await requireTeacher();
  const targetDate = date ?? todayISODate();

  const year = await getCurrentYear();
  if (!year) return { ok: false, message: "Année scolaire non configurée." };

  const entries = await listTimetableEntries(year.id as string);
  const entry = entries.find((e) => e.id === entryId);
  if (!entry) return { ok: false, message: "Séance introuvable." };

  if (entry.teacher_id !== session.sub) {
    return { ok: false, message: "Vous n'êtes pas le professeur de cette séance." };
  }

  const resolved: ResolvedEntry = {
    entryId: entry.id,
    teacherId: entry.teacher_id,
    classId: entry.class_id,
    subjectId: entry.subject_id,
    slotId: entry.period_slot_id,
    startMinutes: 0,
    endMinutes: 0,
    room: entry.room,
    groupLabel: entry.group_label,
    isReplacement: false,
    isAdhoc: false,
    exceptionId: null,
  };

  try {
    const resolution = await resolveEntryToSession(resolved, targetDate);
    return { ok: true, sessionId: resolution.session.id };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Erreur lors de l'ouverture de la séance." };
  }
}

export type TeacherWeekEntry = {
  entryId: string;
  dayOfWeek: number;
  slotLabel: string;
  startTime: string;
  endTime: string;
  className: string;
  subjectName: string;
  room: string | null;
  groupLabel: string | null;
  isActive: boolean;
};

export async function getMyTimetable(): Promise<{ entries: TeacherWeekEntry[]; teacherName: string }> {
  const session = await requireTeacher();
  const year = await getCurrentYear();
  if (!year) return { entries: [], teacherName: session.name };

  const all = await listTimetableEntries(year.id as string);
  const mine = all
    .filter((e) => e.teacher_id === session.sub)
    .map((e) => ({
      entryId: e.id,
      dayOfWeek: e.day_of_week,
      slotLabel: e.slot_label ?? "—",
      startTime: e.slot_start_time ?? "",
      endTime: e.slot_end_time ?? "",
      className: e.class_name ?? "—",
      subjectName: e.subject_name ?? "—",
      room: e.room,
      groupLabel: e.group_label,
      isActive: e.is_active,
    }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));

  return { entries: mine, teacherName: session.name };
}

export async function getMyHistory() {
  const session = await requireTeacher();
  const views = await listSessionViewsForTeacher(session.sub);
  return views.map((v) => ({
    id: v.id,
    date: v.date,
    className: v.class_name ?? "—",
    subjectName: v.subject_name ?? "—",
    slotLabel: v.slot_label ?? "—",
    status: v.status,
    submittedAt: v.submitted_at,
  }));
}