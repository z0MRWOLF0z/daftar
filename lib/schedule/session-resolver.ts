import "server-only";
import {
  findOrCreateSession,
  findTermForDate,
  getRecordsForSession,
  listStudentsByClass,
} from "@/lib/db/queries";
import type { AttendanceRecordRow, AttendanceSessionRow } from "@/lib/db/types";
import type { ResolvedEntry } from "./current-session";

export interface RosterItem {
  studentId: string;
  lastName: string;
  firstName: string;
  fullName: string;
  matricule: string | null;
  groupLabel: string | null;
  record: AttendanceRecordRow | null;
}

export interface SessionResolution {
  session: AttendanceSessionRow;
  roster: RosterItem[];
}

/**
 * Crée (idempotente) la séance d'appel concrète pour une entrée résolue,
 * puis charge l'effectif et les présences déjà saisies.
 */
export async function resolveEntryToSession(entry: ResolvedEntry, date: string): Promise<SessionResolution> {
  if (!entry.subjectId) {
    throw new Error("La matière de cette séance est manquante.");
  }

  const termId = await findTermForDate(date);
  if (!termId) {
    throw new Error("Aucun trimestre ne couvre cette date.");
  }

  const session: AttendanceSessionRow = await findOrCreateSession({
    timetable_entry_id: entry.entryId,
    class_id: entry.classId,
    subject_id: entry.subjectId,
    period_slot_id: entry.slotId,
    teacher_id: entry.teacherId,
    date,
    term_id: termId,
  });

  const students = await listStudentsByClass(entry.classId, true);
  const roster: RosterItem[] = (
    entry.groupLabel
      ? students.filter((s) => s.group_label === entry.groupLabel)
      : students
  ).map((s) => ({
    studentId: s.id,
    lastName: s.last_name,
    firstName: s.first_name,
    fullName: `${s.last_name} ${s.first_name}`,
    matricule: s.matricule,
    groupLabel: s.group_label,
    record: null,
  }));

  const records = await getRecordsForSession(session.id);
  const byStudent = new Map(records.map((r) => [r.student_id, r]));
  for (const item of roster) {
    item.record = byStudent.get(item.studentId) ?? null;
  }

  return { session, roster };
}