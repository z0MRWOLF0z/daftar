import "server-only";
import { getDb } from "./client";

export interface ReportFilters {
  classId?: string;
  subjectId?: string;
  teacherId?: string;
  studentId?: string;
  from?: string;
  to?: string;
}

export interface ReportRow {
  sessionId: string;
  date: string;
  className: string;
  subjectName: string;
  teacherName: string;
  slotLabel: string;
  studentId: string;
  studentName: string;
  matricule: string | null;
  status: string;
  sessionStatus: string;
}

/** Une ligne par élève par séance. Jointures via PostgREST. */
export async function queryReport(filters: ReportFilters): Promise<ReportRow[]> {
  const db = getDb();
  let q = db.from("attendance_records").select(
    `status,
     session_id,
     session:attendance_sessions!inner(
       id,date,status,class_id,subject_id,teacher_id,period_slot_id,
       class:classes(name,niveau),
       subject:subjects(name),
       teacher:teachers!teacher_id(full_name),
       slot:period_slots(label)
     ),
     student:students(first_name,last_name,matricule)`,
  );

  if (filters.classId) q = q.eq("session.class_id", filters.classId);
  if (filters.subjectId) q = q.eq("session.subject_id", filters.subjectId);
  if (filters.teacherId) q = q.eq("session.teacher_id", filters.teacherId);
  if (filters.studentId) q = q.eq("student_id", filters.studentId);
  if (filters.from) q = q.gte("session.date", filters.from);
  if (filters.to) q = q.lte("session.date", filters.to);

  q = q.order("date", { foreignTable: "session", ascending: true }).limit(5000);

  const res = await q;
  if (res.error) throw new Error(`rapport : ${res.error.message}`);
  const rows = res.data as Record<string, unknown>[];

  return rows.map((r) => {
    const s = (r.session as Record<string, unknown>) || {};
    const c = (s.class as Record<string, unknown>) || {};
    const sub = (s.subject as Record<string, unknown>) || {};
    const t = (s.teacher as Record<string, unknown>) || {};
    const sl = (s.slot as Record<string, unknown>) || {};
    const st = (r.student as Record<string, unknown>) || {};
    return {
      sessionId: s.id as string,
      date: s.date as string,
      className: (c.name as string) ?? "—",
      subjectName: (sub.name as string) ?? "—",
      teacherName: (t.full_name as string) ?? "—",
      slotLabel: (sl.label as string) ?? "—",
      studentId: r.student_id as string,
      studentName:
        `${(st.last_name as string) ?? ""} ${(st.first_name as string) ?? ""}`.trim() || "—",
      matricule: (st.matricule as string | null) ?? null,
      status: r.status as string,
      sessionStatus: s.status as string,
    };
  });
}

export interface ReportSummary {
  total: number;
  present: number;
  absent: number;
  retard: number;
  justifie: number;
  rate: number;
}

export function summarize(rows: ReportRow[]): ReportSummary {
  let present = 0;
  let absent = 0;
  let retard = 0;
  let justifie = 0;
  for (const r of rows) {
    if (r.status === "present") present += 1;
    else if (r.status === "absent") absent += 1;
    else if (r.status === "retard") retard += 1;
    else if (r.status === "absent_justifie") justifie += 1;
  }
  const considered = present + absent + retard + justifie;
  const rate = considered > 0 ? Math.round((present / considered) * 100) : 0;
  return { total: considered, present, absent, retard, justifie, rate };
}