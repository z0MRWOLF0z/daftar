import "server-only";
import { getDb } from "./client";
import {
  unwrap,
  type AttendanceRecordRow,
  type AttendanceSessionRow,
  type ScheduleExceptionType,
  type TeacherRow,
} from "./types";

// ---------------------------------------------------------------- admins

export async function countAdmins(): Promise<number> {
  const res = await getDb().from("admins").select("id", { count: "exact", head: true });
  if (res.error) throw new Error(`admins : ${res.error.message}`);
  return res.count ?? 0;
}

export async function listAdmins() {
  const res = await getDb().from("admins").select("*").order("created_at");
  return unwrap(res, "Liste des administrateurs");
}

export async function findAdminByEmail(email: string) {
  const res = await getDb().from("admins").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (res.error) throw new Error(`admin ${email} : ${res.error.message}`);
  return res.data as Record<string, unknown> | null;
}

export async function insertAdmin(row: {
  full_name: string;
  email: string;
  password_hash: string;
  role: "super_admin" | "admin";
}) {
  const res = await getDb()
    .from("admins")
    .insert({ ...row, email: row.email.toLowerCase(), is_active: true })
    .select()
    .single();
  return unwrap(res, "Création de l'administrateur");
}

export async function setAdminActive(id: string, is_active: boolean) {
  const res = await getDb().from("admins").update({ is_active }).eq("id", id);
  if (res.error) throw new Error(`admin ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- teachers

export async function listTeachers(activeOnly = false) {
  let q = getDb().from("teachers").select("*").order("full_name");
  if (activeOnly) q = q.eq("is_active", true);
  return unwrap(q, "Liste des enseignants");
}

export async function getTeacher(id: string): Promise<TeacherRow | null> {
  const res = await getDb().from("teachers").select("*").eq("id", id).maybeSingle();
  if (res.error) throw new Error(`enseignant ${id} : ${res.error.message}`);
  return res.data;
}

export async function insertTeacher(row: {
  full_name: string;
  access_key_hash: string;
  access_key_display: string;
  phone: string | null;
  is_active: boolean;
  created_by: string;
}) {
  const res = await getDb().from("teachers").insert(row).select().single();
  return unwrap(res, "Création de l'enseignant");
}

export async function setTeacherActive(id: string, is_active: boolean) {
  const res = await getDb().from("teachers").update({ is_active }).eq("id", id);
  if (res.error) throw new Error(`enseignant ${id} : ${res.error.message}`);
}

export async function updateTeacher(id: string, patch: { full_name?: string; phone?: string | null }) {
  const res = await getDb().from("teachers").update(patch).eq("id", id);
  if (res.error) throw new Error(`enseignant ${id} : ${res.error.message}`);
}

export async function teacherHasAnySession(id: string): Promise<boolean> {
  const res = await getDb()
    .from("attendance_sessions")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", id);
  if (res.error) throw new Error(`sessions enseignant ${id} : ${res.error.message}`);
  return (res.count ?? 0) > 0;
}

// ---------------------------------------------------------------- years & terms

export async function getCurrentYear() {
  const res = await getDb().from("academic_years").select("*").eq("is_current", true).maybeSingle();
  if (res.error) throw new Error(`année en cours : ${res.error.message}`);
  return res.data;
}

export async function listYears() {
  return unwrap(getDb().from("academic_years").select("*").order("start_date", { ascending: false }), "Années scolaires");
}

export async function insertYear(row: { label: string; start_date: string; end_date: string; is_current: boolean }) {
  const res = await getDb().from("academic_years").insert(row).select().single();
  return unwrap(res, "Création de l'année scolaire");
}

export async function setCurrentYear(id: string) {
  const db = getDb();
  const res1 = await db.from("academic_years").update({ is_current: false }).neq("id", id);
  if (res1.error) throw new Error(`année scolaire : ${res1.error.message}`);
  const res2 = await db.from("academic_years").update({ is_current: true }).eq("id", id);
  if (res2.error) throw new Error(`année scolaire : ${res2.error.message}`);
}

export async function getTermsForYear(yearId: string) {
  return unwrap(getDb().from("terms").select("*").eq("academic_year_id", yearId).order("number"), "Trimestres");
}

export async function upsertTerms(rows: { academic_year_id: string; number: number; start_date: string; end_date: string }[]) {
  const db = getDb();
  const del = await db.from("terms").delete().eq("academic_year_id", rows[0].academic_year_id);
  if (del.error) throw new Error(`trimestres : ${del.error.message}`);
  const res = await db.from("terms").insert(rows);
  if (res.error) throw new Error(`trimestres : ${res.error.message}`);
}

/** Le terme qui contient une date donnée, pour le plus récent start_date. */
export async function findTermForDate(date: string): Promise<string | null> {
  const db = getDb();
  const year = await getCurrentYear();
  if (!year) return null;
  const res = await db
    .from("terms")
    .select("id")
    .eq("academic_year_id", year.id)
    .lte("start_date", date)
    .gte("end_date", date)
    .maybeSingle();
  if (res.error) throw new Error(`trimestre : ${res.error.message}`);
  return (res.data as { id: string } | null)?.id ?? null;
}

// ---------------------------------------------------------------- subjects

export async function listSubjects() {
  return unwrap(getDb().from("subjects").select("*").order("name"), "Matières");
}

export async function insertSubject(name: string) {
  const res = await getDb().from("subjects").insert({ name }).select().single();
  return unwrap(res, "Création de la matière");
}

export async function insertSubjects(names: string[]) {
  if (names.length === 0) return [];
  const res = await getDb().from("subjects").insert(names.map((name) => ({ name }))).select("id");
  return unwrap(res, "Création des matières");
}

export async function renameSubject(id: string, name: string) {
  const res = await getDb().from("subjects").update({ name }).eq("id", id);
  if (res.error) throw new Error(`matière ${id} : ${res.error.message}`);
}

export async function deleteSubject(id: string) {
  const res = await getDb().from("subjects").delete().eq("id", id);
  if (res.error) throw new Error(`matière ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- classes

export async function listClasses() {
  const res = await getDb()
    .from("classes")
    .select("*, academic_year:academic_years(label)")
    .order("name");
  return unwrap(res, "Classes");
}

export async function insertClass(row: { name: string; niveau: string; filiere: string | null; academic_year_id: string }) {
  const res = await getDb().from("classes").insert(row).select().single();
  return unwrap(res, "Création de la classe");
}

export async function updateClass(id: string, patch: { name?: string; niveau?: string; filiere?: string | null }) {
  const res = await getDb().from("classes").update(patch).eq("id", id);
  if (res.error) throw new Error(`classe ${id} : ${res.error.message}`);
}

export async function classHasSessions(id: string): Promise<boolean> {
  const res = await getDb()
    .from("attendance_sessions")
    .select("id", { count: "exact", head: true })
    .eq("class_id", id);
  if (res.error) throw new Error(`sessions classe ${id} : ${res.error.message}`);
  return (res.count ?? 0) > 0;
}

export async function deleteClass(id: string) {
  const res = await getDb().from("classes").delete().eq("id", id);
  if (res.error) throw new Error(`classe ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- students

export async function listStudentsByClass(classId: string, activeOnly = false) {
  let q = getDb().from("students").select("*").eq("class_id", classId).order("last_name").order("first_name");
  if (activeOnly) q = q.eq("is_active", true);
  return unwrap(q, `Élèves de la classe ${classId}`);
}

export async function listAllStudents() {
  return unwrap(getDb().from("students").select("*, class:classes(name)").order("last_name"), "Élèves");
}

export async function insertStudents(rows: {
  first_name: string;
  last_name: string;
  matricule: string | null;
  class_id: string;
  group_label: string | null;
}[]) {
  const res = await getDb()
    .from("students")
    .insert(rows.map((r) => ({ ...r, is_active: true })));
  if (res.error) throw new Error(`élèves : ${res.error.message}`);
}

export const insertSchoolStudents = insertStudents;

export async function listCurrentTermRange() {
  const year = await getCurrentYear();
  if (!year) return await listAllTerms();
  return getTermsForYear(year.id as string);
}

export async function listAllTerms() {
  return unwrap(getDb().from("terms").select("*").order("number"), "Trimestres");
}

export async function updateStudent(
  id: string,
  patch: { first_name?: string; last_name?: string; matricule?: string | null; group_label?: string | null; is_active?: boolean },
) {
  const res = await getDb().from("students").update(patch).eq("id", id);
  if (res.error) throw new Error(`élève ${id} : ${res.error.message}`);
}

export async function deleteStudent(id: string) {
  const res = await getDb().from("students").delete().eq("id", id);
  if (res.error) throw new Error(`élève ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- slots & days

export async function listSlots() {
  return unwrap(getDb().from("period_slots").select("*").order("order_index"), "Séances");
}

export async function replaceAllSlots(rows: {
  label: string;
  start_time: string;
  end_time: string;
  order_index: number;
  is_break: boolean;
}[]) {
  const db = getDb();
  const del = await db.from("period_slots").delete().gte("order_index", 0);
  if (del.error) throw new Error(`grille des séances : ${del.error.message}`);
  const res = await db.from("period_slots").insert(rows);
  if (res.error) throw new Error(`grille des séances : ${res.error.message}`);
}

export async function listActiveDays(): Promise<Record<number, boolean>> {
  const rows = await unwrap(getDb().from("active_days").select("*"), "Jours actifs");
  const map: Record<number, boolean> = { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false };
  for (const r of rows) map[r.day_of_week] = r.is_active;
  return map;
}

export async function setActiveDays(active: number[]) {
  const db = getDb();
  const rows = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ day_of_week: d, is_active: active.includes(d) }));
  const res = await db.from("active_days").upsert(rows, { onConflict: "day_of_week" });
  if (res.error) throw new Error(`jours actifs : ${res.error.message}`);
}

// ---------------------------------------------------------------- timetable

export interface TimetableEntryView {
  id: string;
  academic_year_id: string;
  day_of_week: number;
  period_slot_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  room: string | null;
  group_label: string | null;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
  class_name?: string;
  subject_name?: string;
  teacher_full_name?: string;
  slot_label?: string;
  slot_start_time?: string;
  slot_end_time?: string;
}

export async function listTimetableEntries(yearId: string) {
  const res = await getDb()
    .from("timetable_entries")
    .select(
      `*,
      class:classes(name),
      subject:subjects(name),
      teacher:teachers(full_name),
      slot:period_slots(label, start_time, end_time)`,
    )
    .eq("academic_year_id", yearId)
    .order("day_of_week")
    .order("period_slot_id");
  const rows = await unwrap(res, "Emploi du temps");
  return rows.map((r) => normalizeEntry(r));
}

function normalizeEntry(r: Record<string, unknown>): TimetableEntryView {
  const c = (r.class as { name?: string }) || {};
  const s = (r.subject as { name?: string }) || {};
  const t = (r.teacher as { full_name?: string }) || {};
  const sl = (r.slot as { label?: string; start_time?: string; end_time?: string }) || {};
  return {
    id: r.id as string,
    academic_year_id: r.academic_year_id as string,
    day_of_week: r.day_of_week as number,
    period_slot_id: r.period_slot_id as string,
    class_id: r.class_id as string,
    subject_id: r.subject_id as string,
    teacher_id: r.teacher_id as string,
    room: (r.room as string) ?? null,
    group_label: (r.group_label as string) ?? null,
    valid_from: r.valid_from as string,
    valid_until: (r.valid_until as string) ?? null,
    is_active: r.is_active as boolean,
    class_name: c.name,
    subject_name: s.name,
    teacher_full_name: t.full_name,
    slot_label: sl.label,
    slot_start_time: sl.start_time,
    slot_end_time: sl.end_time,
  };
}

export async function insertTimetableEntry(row: {
  academic_year_id: string;
  day_of_week: number;
  period_slot_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  room: string | null;
  group_label: string | null;
  valid_from: string;
  valid_until: string | null;
}) {
  const res = await getDb().from("timetable_entries").insert({ ...row, is_active: true }).select().single();
  return unwrap(res, "Création de la séance");
}

export async function insertTimetableEntries(
  rows: Array<{
    academic_year_id: string;
    day_of_week: number;
    period_slot_id: string;
    class_id: string;
    subject_id: string;
    teacher_id: string;
    room: string | null;
    group_label: string | null;
    valid_from: string;
    valid_until: string | null;
    is_active?: boolean;
  }>,
) {
  if (rows.length === 0) return [];
  const res = await getDb()
    .from("timetable_entries")
    .insert(rows.map((r) => ({ ...r, is_active: r.is_active ?? true })))
    .select("id");
  return unwrap(res, "Création des séances");
}

export async function copyTimetableDay(yearId: string, fromDay: number, toDays: number[]) {
  const src = await getDb()
    .from("timetable_entries")
    .select(
      "academic_year_id, day_of_week, period_slot_id, class_id, subject_id, teacher_id, room, group_label, valid_from, valid_until, is_active",
    )
    .eq("academic_year_id", yearId)
    .eq("day_of_week", fromDay);
  if (src.error) throw new Error(`lecture du jour ${fromDay} : ${src.error.message}`);
  const rows = src.data ?? [];
  await insertTimetableEntries(toDays.flatMap((d) => rows.map((r) => ({ ...r, day_of_week: d }))));
}

export async function deleteTimetableEntry(id: string) {
  const res = await getDb().from("timetable_entries").delete().eq("id", id);
  if (res.error) throw new Error(`séance ${id} : ${res.error.message}`);
}

export async function toggleTimetableEntryActive(id: string, is_active: boolean) {
  const res = await getDb().from("timetable_entries").update({ is_active }).eq("id", id);
  if (res.error) throw new Error(`séance ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- exceptions

export interface ExceptionView extends Record<string, unknown> {
  id: string;
  date: string;
  timetable_entry_id: string | null;
  class_id: string;
  period_slot_id: string;
  subject_id: string | null;
  type: string;
  replacement_teacher_id: string | null;
  new_room: string | null;
  reason: string | null;
  created_by: string;
  class_name?: string;
  subject_name?: string;
  replacement_name?: string;
  teacher_full_name?: string;
  slot_label?: string;
  replacement_teacher_name?: string | null;
}

export async function listExceptions(from?: string, to?: string) {
  let q = getDb()
    .from("schedule_exceptions")
    .select(
      `*,
      class:classes(name),
      subject:subjects(name),
      replacement:teachers(full_name)`,
    )
    .order("date", { ascending: false })
    .limit(500);
  if (from) q = q.gte("date", from);
  if (to) q = q.lte("date", to);
  const rows = await unwrap(q, "Exceptions");
  return rows.map((r) => {
    const c = (r.class as { name?: string }) || {};
    const s = (r.subject as { name?: string }) || {};
    const t = (r.replacement as { full_name?: string }) || {};
    return { ...r, class_name: c.name, subject_name: s.name, replacement_name: t.full_name };
  }) as ExceptionView[];
}

export async function insertException(row: {
  date: string;
  timetable_entry_id: string | null;
  class_id: string;
  period_slot_id: string;
  subject_id: string | null;
  type: ScheduleExceptionType;
  replacement_teacher_id: string | null;
  new_room: string | null;
  reason: string | null;
  created_by: string;
}) {
  const res = await getDb().from("schedule_exceptions").insert(row).select().single();
  return unwrap(res, "Création de l'exception");
}

export async function deleteException(id: string) {
  const res = await getDb().from("schedule_exceptions").delete().eq("id", id);
  if (res.error) throw new Error(`exception ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- holidays

export async function listHolidays() {
  return unwrap(getDb().from("school_holidays").select("*").order("start_date", { ascending: false }), "Jours fériés");
}

export async function insertHoliday(row: { label: string; start_date: string; end_date: string }) {
  const res = await getDb().from("school_holidays").insert(row).select().single();
  return unwrap(res, "Création du congé");
}

export async function deleteHoliday(id: string) {
  const res = await getDb().from("school_holidays").delete().eq("id", id);
  if (res.error) throw new Error(`congé ${id} : ${res.error.message}`);
}

// ---------------------------------------------------------------- sessions

export async function findOrCreateSession(row: {
  timetable_entry_id: string | null;
  class_id: string;
  subject_id: string;
  period_slot_id: string;
  teacher_id: string;
  date: string;
  term_id: string;
}): Promise<AttendanceSessionRow> {
  const db = getDb();
  const existing = await db
    .from("attendance_sessions")
    .select("*")
    .eq("class_id", row.class_id)
    .eq("subject_id", row.subject_id)
    .eq("date", row.date)
    .eq("period_slot_id", row.period_slot_id)
    .maybeSingle();
  if (existing.error) throw new Error(`séance : ${existing.error.message}`);
  if (existing.data) return existing.data as AttendanceSessionRow;

  const created = await db
    .from("attendance_sessions")
    .insert({ ...row, status: "ouverte" })
    .select()
    .single();
  if (created.error) throw new Error(`séance : ${created.error.message}`);
  return created.data as AttendanceSessionRow;
}

export interface SessionView {
  id: string;
  timetable_entry_id: string | null;
  class_id: string;
  subject_id: string;
  period_slot_id: string;
  teacher_id: string;
  date: string;
  status: string;
  submitted_at: string | null;
  submitted_by: string | null;
  class_name?: string;
  subject_name?: string;
  room?: string | null;
  group_label?: string | null;
  slot_label?: string;
  slot_start_time?: string;
  slot_end_time?: string;
  teacher_full_name?: string;
}

export async function getSessionView(id: string): Promise<SessionView | null> {
  const res = await getDb()
    .from("attendance_sessions")
    .select(
      `*,
      class:classes(name),
      subject:subjects(name),
      teacher:teachers!teacher_id(full_name),
      slot:period_slots(label, start_time, end_time),
      entry:timetable_entries(room, group_label)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (res.error) throw new Error(`séance ${id} : ${res.error.message}`);
  if (!res.data) return null;
  const r = res.data as Record<string, unknown>;
  const c = (r.class as { name?: string }) || {};
  const s = (r.subject as { name?: string }) || {};
  const t = (r.teacher as { full_name?: string }) || {};
  const sl = (r.slot as { label?: string; start_time?: string; end_time?: string }) || {};
  const e = (r.entry as { room?: string | null; group_label?: string | null }) || {};
  return {
    id: r.id as string,
    timetable_entry_id: (r.timetable_entry_id as string) ?? null,
    class_id: r.class_id as string,
    subject_id: r.subject_id as string,
    period_slot_id: r.period_slot_id as string,
    teacher_id: r.teacher_id as string,
    date: r.date as string,
    status: r.status as string,
    submitted_at: (r.submitted_at as string) ?? null,
    submitted_by: (r.submitted_by as string) ?? null,
    class_name: c.name,
    subject_name: s.name,
    room: (e.room as string | null) ?? null,
    group_label: (e.group_label as string | null) ?? null,
    slot_label: sl.label,
    slot_start_time: sl.start_time,
    slot_end_time: sl.end_time,
    teacher_full_name: t.full_name,
  };
}

export async function listSessionViewsForTeacher(teacherId: string, limit = 200) {
  const res = await getDb()
    .from("attendance_sessions")
    .select(
      `*,
      class:classes(name),
      subject:subjects(name),
      teacher:teachers!teacher_id(full_name),
      slot:period_slots(label, start_time, end_time)`,
    )
    .eq("teacher_id", teacherId)
    .order("date", { ascending: false })
    .order("period_slot_id")
    .limit(limit);
  if (res.error) throw new Error(`historique : ${res.error.message}`);
  const rows = res.data as Record<string, unknown>[];
  return rows.map((r) => {
    const c = (r.class as { name?: string }) || {};
    const s = (r.subject as { name?: string }) || {};
    const t = (r.teacher as { full_name?: string }) || {};
    const sl = (r.slot as { label?: string }) || {};
    return {
      id: r.id as string,
      class_id: r.class_id as string,
      subject_id: r.subject_id as string,
      period_slot_id: r.period_slot_id as string,
      teacher_id: r.teacher_id as string,
      date: r.date as string,
      status: r.status as string,
      submitted_at: (r.submitted_at as string) ?? null,
      submitted_by: (r.submitted_by as string) ?? null,
      class_name: c.name,
      subject_name: s.name,
      teacher_full_name: t.full_name,
      slot_label: sl.label,
    };
  });
}

export async function setSessionSubmitted(id: string, teacherId: string, submittedAt: string) {
  const res = await getDb()
    .from("attendance_sessions")
    .update({ status: "soumise", submitted_at: submittedAt, submitted_by: teacherId })
    .eq("id", id);
  if (res.error) throw new Error(`enregistrement de l'appel : ${res.error.message}`);
}

export async function setSessionAdminModified(id: string, subtitle?: string) {
  const res = await getDb()
    .from("attendance_sessions")
    .update({ status: "modifiee_admin", submitted_at: subtitle ?? undefined })
    .eq("id", id);
  if (res.error) throw new Error(`séance modifiée : ${res.error.message}`);
}

// ---------------------------------------------------------------- records

export async function getRecordsForSession(sessionId: string): Promise<AttendanceRecordRow[]> {
  return unwrap(
    getDb().from("attendance_records").select("*").eq("session_id", sessionId),
    `Appels de la séance ${sessionId}`,
  );
}

export async function upsertRecords(rows: { session_id: string; student_id: string; status: string; note: string | null }[]) {
  if (rows.length === 0) return;
  const res = await getDb()
    .from("attendance_records")
    .upsert(rows, { onConflict: "session_id,student_id" });
  if (res.error) throw new Error(`appels : ${res.error.message}`);
}

// ---------------------------------------------------------------- oversight & KPI

export interface TodaySessionStatus {
  entryId: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  slotId: string;
  slotLabel: string;
  startTime: string;
  endTime: string;
  groupLabel: string | null;
  room: string | null;
  state: "realise" | "en_cours" | "manquant";
  sessionStatus: string | null;
  sessionId: string | null;
  submittedAt: string | null;
}

/** Supervision du jour pour l'administration : séances prévues vs réalisées. */
export async function getTodayOversight(date: string, weekday: number, nowMinutes: number) {
  const db = getDb();
  const year = await getCurrentYear();
  if (!year) return [] as TodaySessionStatus[];

  const [entries, todaySessions] = await Promise.all([
    db
      .from("timetable_entries")
      .select(
        `*,
         class:classes(name),
         subject:subjects(name),
         teacher:teachers(full_name),
         slot:period_slots(label, start_time, end_time)`,
      )
      .eq("academic_year_id", year.id)
      .eq("day_of_week", weekday)
      .eq("is_active", true)
      .lte("valid_from", date)
      .or(`valid_until.is.null,valid_until.gte.${date}`),
    db
      .from("attendance_sessions")
      .select("id,class_id,subject_id,period_slot_id,status,submitted_at")
      .eq("date", date),
  ]);

  if (entries.error) throw new Error(`emploi du temps : ${entries.error.message}`);
  if (todaySessions.error) throw new Error(`séances : ${todaySessions.error.message}`);

  const byKey = new Map<string, (typeof todaySessions.data)[number]>();
  for (const s of todaySessions.data) {
    byKey.set(`${s.class_id}:${s.subject_id}:${s.period_slot_id}`, s);
  }

  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  return (entries.data as Record<string, unknown>[]).map((r) => {
    const c = (r.class as { name?: string }) || {};
    const s = (r.subject as { name?: string }) || {};
    const t = (r.teacher as { full_name?: string }) || {};
    const sl = (r.slot as { label?: string; start_time?: string; end_time?: string }) || {};
    const key = `${r.class_id}:${r.subject_id}:${r.period_slot_id}`;
    const sess = byKey.get(key);
    const startMin = toMin(sl.start_time ?? "00:00");
    const endMin = toMin(sl.end_time ?? "00:00");

    let state: TodaySessionStatus["state"] = "manquant";
    let sessionStatus: string | null = null;
    if (sess) {
      sessionStatus = sess.status;
      if (sess.status === "soumise") state = "realise";
      else state = nowMinutes < endMin ? "en_cours" : "manquant";
    } else {
      state = nowMinutes < endMin ? "en_cours" : "manquant";
    }

    return {
      entryId: r.id as string,
      classId: r.class_id as string,
      className: c.name ?? "—",
      subjectId: r.subject_id as string,
      subjectName: s.name ?? "—",
      teacherId: r.teacher_id as string,
      teacherName: t.full_name ?? "—",
      slotId: r.period_slot_id as string,
      slotLabel: sl.label ?? "—",
      startTime: sl.start_time ?? "00:00",
      endTime: sl.end_time ?? "00:00",
      groupLabel: (r.group_label as string | null) ?? null,
      room: (r.room as string | null) ?? null,
      state,
      sessionStatus,
      sessionId: sess?.id ?? null,
      submittedAt: sess?.submitted_at ?? null,
    } as TodaySessionStatus;
  });
}

export interface DayStats {
  sessions: number;
  submitted: number;
  present: number;
  absent: number;
  retard: number;
  justifie: number;
  rate: number;
}

export async function getDayStats(date: string): Promise<DayStats> {
  const db = getDb();
  const [sessions, records] = await Promise.all([
    db.from("attendance_sessions").select("id,status").eq("date", date),
    db
      .from("attendance_records")
      .select(
        `status,
         session:attendance_sessions!inner(date)`,
      )
      .eq("session.date", date),
  ]);
  if (sessions.error || records.error) {
    throw new Error("statistiques du jour : données indisponibles.");
  }
  let present = 0;
  let absent = 0;
  let retard = 0;
  let justifie = 0;
  for (const r of records.data as { status: string }[]) {
    if (r.status === "present") present += 1;
    else if (r.status === "absent") absent += 1;
    else if (r.status === "retard") retard += 1;
    else if (r.status === "absent_justifie") justifie += 1;
  }
  const total = present + absent + retard + justifie;
  return {
    sessions: (sessions.data as unknown[]).length,
    submitted: (sessions.data as { status: string }[]).filter((s) => s.status !== "ouverte").length,
    present,
    absent,
    retard,
    justifie,
    rate: total === 0 ? 0 : Math.round((present / total) * 100),
  };
}

// ---------------------------------------------------------------- audit

export async function insertAudit(row: {
  actor_type: "admin" | "teacher";
  actor_id: string;
  action: string;
  target_table?: string | null;
  target_id?: string | null;
  detail?: Record<string, unknown> | null;
}) {
  const res = await getDb()
    .from("audit_log")
    .insert({ ...row, target_table: row.target_table ?? null, target_id: row.target_id ?? null, detail: row.detail ?? null });
  if (res.error) throw new Error(`journal d'audit : ${res.error.message}`);
}

export async function listAudit(limit = 100) {
  return unwrap(getDb().from("audit_log").select("*").order("created_at", { ascending: false }).limit(limit), "Journal d'audit");
}