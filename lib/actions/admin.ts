"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin-session";
import {
  countAdmins,
  copyTimetableDay,
  deleteClass,
  deleteException,
  deleteHoliday,
  deleteStudent,
  deleteSubject,
  deleteTimetableEntry,
  findAdminByEmail,
  getCurrentYear,
  insertAdmin,
  insertClass,
  insertException,
  insertHoliday,
  insertSchoolStudents,
  insertSubject,
  insertSubjects,
  insertTeacher,
  insertTimetableEntries,
  insertTimetableEntry,
  insertYear,
  listCurrentTermRange,
  listSubjects,
  renameSubject,
  replaceAllSlots,
  setActiveDays,
  setAdminActive,
  setCurrentYear,
  setTeacherActive,
  toggleTimetableEntryActive,
  updateClass,
  updateStudent,
  updateTeacher,
  upsertTerms,
} from "@/lib/db/queries";
import { generateAccessKey, hashSecret } from "@/lib/auth/keys";
import { capitalizeName, parseStudentList } from "@/lib/csv";

const dateRe = /^\d{4}-\d{2}-\d{2}$/;

// ------------------------------------------------------------------ admins

export async function createAdminAccount(raw: { fullName: string; email: string; password: string; role: "admin" | "super_admin" }) {
  await requireAdmin("super_admin");
  const fullName = z.string().min(3).parse(raw.fullName);
  const email = z.string().email().parse(raw.email);
  const password = z.string().min(10).parse(raw.password);
  const role = z.enum(["admin", "super_admin"]).parse(raw.role);

  const exists = await findAdminByEmail(email);
  if (exists) throw new Error("Un compte avec cet e-mail existe déjà.");

  const passwordHash = await hashSecret(password);
  await insertAdmin({ full_name: fullName, email: email.toLowerCase(), password_hash: passwordHash, role });
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function deactivateAdmin(adminId: string, active: boolean) {
  const session = await requireAdmin("super_admin");
  if (adminId === session.sub) throw new Error("Vous ne pouvez pas désactiver votre propre compte.");
  const total = await countAdmins();
  if (total <= 1 && !active) throw new Error("Impossible : c'est le dernier compte administrateur.");
  await setAdminActive(adminId, active);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

// ------------------------------------------------------------------ teachers

export async function createTeacher(raw: { fullName: string; phone: string | null }): Promise<{ ok: boolean; key: string }> {
  const session = await requireAdmin();
  const fullName = z.string().min(3).max(120).parse(raw.fullName);
  const phone = z.string().max(40).nullable().parse(raw.phone ?? null);

  const key = generateAccessKey();
  const accessKeyHash = await hashSecret(key);

  await insertTeacher({
    full_name: fullName,
    access_key_hash: accessKeyHash,
    access_key_display: key,
    phone,
    is_active: true,
    created_by: session.sub,
  });

  revalidatePath("/admin/enseignants");
  return { ok: true, key };
}

export async function toggleTeacherActive(teacherId: string, active: boolean) {
  await requireAdmin();
  await setTeacherActive(teacherId, active);
  revalidatePath("/admin/enseignants");
  return { ok: true };
}

export async function updateTeacherInfo(teacherId: string, raw: { fullName: string; phone: string | null }) {
  await requireAdmin();
  const fullName = z.string().min(3).max(120).parse(raw.fullName);
  const phone = z.string().max(40).nullable().parse(raw.phone ?? null);
  await updateTeacher(teacherId, { full_name: fullName, phone });
  revalidatePath("/admin/enseignants");
  return { ok: true };
}

// ------------------------------------------------------------------ classes

export async function createClass(raw: { name: string; niveau: string; filiere: string | null }) {
  await requireAdmin();
  const name = z.string().min(2).max(80).parse(raw.name);
  const niveau = z.enum(["1ère", "2ème", "3ème", "4ème"]).parse(raw.niveau);
  const filiere = z.string().max(60).nullable().parse(raw.filiere ?? null);
  const year = await getCurrentYear();
  if (!year) throw new Error("Créez d'abord l'année scolaire.");
  await insertClass({ name, niveau, filiere, academic_year_id: year.id as string });
  revalidatePath("/admin/classes");
  return { ok: true };
}

export async function editClass(classId: string, raw: { name: string; niveau: string; filiere: string | null }) {
  await requireAdmin();
  const name = z.string().min(2).max(80).parse(raw.name);
  const niveau = z.enum(["1ère", "2ème", "3ème", "4ème"]).parse(raw.niveau);
  const filiere = z.string().max(60).nullable().parse(raw.filiere ?? null);
  await updateClass(classId, { name, niveau, filiere });
  revalidatePath("/admin/classes");
  return { ok: true };
}

export async function removeClass(classId: string) {
  await requireAdmin();
  await deleteClass(classId);
  revalidatePath("/admin/classes");
  return { ok: true };
}

// ------------------------------------------------------------------ students

export async function importStudents(classId: string, rawText: string, groupLabel: string | null) {
  await requireAdmin();
  const text = z.string().min(1).parse(rawText);
  const parsed = parseStudentList(text).map((p) => ({
    ...p,
    first_name: capitalizeName(p.first_name),
    last_name: capitalizeName(p.last_name),
  }));
  if (parsed.length === 0) throw new Error("Aucun élève détecté dans le texte fourni.");
  await insertSchoolStudents(
    parsed.map((p) => ({ ...p, class_id: classId, group_label: groupLabel ?? null })),
  );
  revalidatePath("/admin/eleves");
  return { ok: true, count: parsed.length };
}

export async function updateStudentInfo(studentId: string, raw: { firstName: string; lastName: string; matricule: string | null; groupLabel: string | null }) {
  await requireAdmin();
  const firstName = capitalizeName(z.string().min(1).parse(raw.firstName));
  const lastName = capitalizeName(z.string().min(1).parse(raw.lastName));
  const matricule = z.string().max(30).nullable().parse(raw.matricule ?? null);
  const groupLabel = z.string().max(30).nullable().parse(raw.groupLabel ?? null);
  await updateStudent(studentId, { first_name: firstName, last_name: lastName, matricule, group_label: groupLabel });
  revalidatePath("/admin/eleves");
  return { ok: true };
}

export async function toggleStudentActive(studentId: string, active: boolean) {
  await requireAdmin();
  await updateStudent(studentId, { is_active: active });
  revalidatePath("/admin/eleves");
  return { ok: true };
}

export async function removeStudent(studentId: string) {
  await requireAdmin();
  await deleteStudent(studentId);
  revalidatePath("/admin/eleves");
  return { ok: true };
}

// ------------------------------------------------------------------ subjects

export async function createSubject(name: string) {
  await requireAdmin();
  await insertSubject(z.string().min(2).max(80).parse(name));
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function renameSubjectName(subjectId: string, name: string) {
  await requireAdmin();
  await renameSubject(subjectId, z.string().min(2).max(80).parse(name));
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function removeSubject(subjectId: string) {
  await requireAdmin();
  await deleteSubject(subjectId);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function bulkAddSubjects(raw: unknown) {
  await requireAdmin();
  const names = z
    .array(z.string().min(2).max(80).trim())
    .min(1)
    .max(100)
    .parse(raw);
  const existing = await listSubjects();
  const seen = new Set(existing.map((s) => s.name.toLowerCase()));
  const fresh: string[] = [];
  for (const n of names) {
    const key = n.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    fresh.push(n);
  }
  if (fresh.length > 0) await insertSubjects(fresh);
  revalidatePath("/admin/parametres");
  return { ok: true, added: fresh.length, skipped: names.length - fresh.length };
}

// ------------------------------------------------------------------ slots & days

const slotSchema = z.object({
  label: z.string().min(1).max(80),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Heure de début invalide"),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, "Heure de fin invalide"),
  order_index: z.number().int(),
  is_break: z.boolean(),
});

export async function savePeriodSlots(raw: unknown) {
  await requireAdmin();
  const rows = z.array(slotSchema).parse(raw);
  for (const r of rows) {
    if (r.end_time <= r.start_time) throw new Error(`« ${r.label} » : l'heure de fin doit être après l'heure de début.`);
  }
  await replaceAllSlots(rows);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function saveActiveDays(active: number[]) {
  await requireAdmin();
  const days = z.array(z.number().int().min(1).max(7)).parse(active);
  await setActiveDays(days);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

// ------------------------------------------------------------------ timetable

export async function addTimetableEntry(raw: {
  dayOfWeek: number;
  periodSlotId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  room: string | null;
  groupLabel: string | null;
  validFrom: string;
  validUntil: string | null;
}) {
  await requireAdmin();
  const year = await getCurrentYear();
  if (!year) throw new Error("Année scolaire non configurée.");
  const entry = {
    academic_year_id: year.id as string,
    day_of_week: z.number().int().min(1).max(7).parse(raw.dayOfWeek),
    period_slot_id: z.string().uuid().parse(raw.periodSlotId),
    class_id: z.string().uuid().parse(raw.classId),
    subject_id: z.string().uuid().parse(raw.subjectId),
    teacher_id: z.string().uuid().parse(raw.teacherId),
    room: z.string().max(40).nullable().parse(raw.room ?? null),
    group_label: z.string().max(30).nullable().parse(raw.groupLabel ?? null),
    valid_from: z.string().regex(dateRe).parse(raw.validFrom),
    valid_until: z.string().regex(dateRe).nullable().parse(raw.validUntil ?? null),
  };
  await insertTimetableEntry(entry);
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true };
}

export async function removeTimetableEntry(entryId: string) {
  await requireAdmin();
  await deleteTimetableEntry(entryId);
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true };
}

export async function toggleTimetableActive(entryId: string, active: boolean) {
  await requireAdmin();
  await toggleTimetableEntryActive(entryId, active);
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true };
}

const timetableRowSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  periodSlotId: z.string().uuid(),
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid(),
  room: z.string().max(40).nullable(),
  groupLabel: z.string().max(30).nullable(),
  validFrom: z.string().regex(dateRe),
  validUntil: z.string().regex(dateRe).nullable(),
});

export async function bulkAddTimetableEntries(raw: unknown) {
  await requireAdmin();
  const year = await getCurrentYear();
  if (!year) throw new Error("Année scolaire non configurée.");
  const rows = z.array(timetableRowSchema).min(1).max(500).parse(raw);
  await insertTimetableEntries(
    rows.map((r) => ({
      academic_year_id: year.id as string,
      day_of_week: r.dayOfWeek,
      period_slot_id: r.periodSlotId,
      class_id: r.classId,
      subject_id: r.subjectId,
      teacher_id: r.teacherId,
      room: r.room,
      group_label: r.groupLabel,
      valid_from: r.validFrom,
      valid_until: r.validUntil,
    })),
  );
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true, count: rows.length };
}

export async function duplicateTimetableDay(fromDay: number, toDays: number[]) {
  await requireAdmin();
  const year = await getCurrentYear();
  if (!year) throw new Error("Année scolaire non configurée.");
  const from = z.number().int().min(1).max(7).parse(fromDay);
  const to = z.array(z.number().int().min(1).max(7)).min(1).max(6).parse(toDays);
  if (to.includes(from)) throw new Error("Le jour source est aussi dans la liste des jours cibles.");
  await copyTimetableDay(year.id as string, from, to);
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true };
}

// ------------------------------------------------------------------ exceptions

const exceptionType = z.enum(["annulee", "remplacement", "salle_changee", "ajout_exceptionnel"]);

export async function addException(raw: {
  date: string;
  timetableEntryId: string | null;
  classId: string;
  periodSlotId: string;
  subjectId: string | null;
  type: string;
  replacementTeacherId: string | null;
  newRoom: string | null;
  reason: string | null;
}) {
  const session = await requireAdmin();
  const type = exceptionType.parse(raw.type);
  const date = z.string().regex(dateRe).parse(raw.date);
  const classId = z.string().uuid().parse(raw.classId);
  const periodSlotId = z.string().uuid().parse(raw.periodSlotId);

  let subjectId: string | null = null;
  if (raw.subjectId) subjectId = z.string().uuid().parse(raw.subjectId);
  if (type === "ajout_exceptionnel" && !subjectId) {
    // La matière est due à un ajout sans entrée d'emploi du temps.
    throw new Error("Précisez la matière pour une séance exceptionnelle.");
  }

  await insertException({
    date,
    timetable_entry_id: raw.timetableEntryId ? z.string().uuid().parse(raw.timetableEntryId) : null,
    class_id: classId,
    period_slot_id: periodSlotId,
    subject_id: subjectId,
    type,
    replacement_teacher_id: raw.replacementTeacherId ? z.string().uuid().parse(raw.replacementTeacherId) : null,
    new_room: z.string().max(40).nullable().parse(raw.newRoom ?? null),
    reason: z.string().max(300).nullable().parse(raw.reason ?? null),
    created_by: session.sub,
  });
  revalidatePath("/admin/exceptions");
  revalidatePath("/admin/emploi-du-temps");
  return { ok: true };
}

export async function removeException(exceptionId: string) {
  await requireAdmin();
  await deleteException(exceptionId);
  revalidatePath("/admin/exceptions");
  return { ok: true };
}

// ------------------------------------------------------------------ holidays

export async function addHoliday(raw: { label: string; startDate: string; endDate: string }) {
  await requireAdmin();
  const label = z.string().min(2).max(120).parse(raw.label);
  const startDate = z.string().regex(dateRe).parse(raw.startDate);
  const endDate = z.string().regex(dateRe).parse(raw.endDate);
  if (endDate < startDate) throw new Error("La date de fin doit être après la date de début.");
  await insertHoliday({ label, start_date: startDate, end_date: endDate });
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function removeHoliday(holidayId: string) {
  await requireAdmin();
  await deleteHoliday(holidayId);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

// ------------------------------------------------------------------ year / terms

export async function createAcademicYear(raw: { label: string; startDate: string; endDate: string; terms: { number: number; start: string; end: string }[] }) {
  await requireAdmin();
  const label = z.string().min(5).max(20).parse(raw.label);
  const startDate = z.string().regex(dateRe).parse(raw.startDate);
  const endDate = z.string().regex(dateRe).parse(raw.endDate);
  const terms = z
    .array(z.object({ number: z.literal(1).or(z.literal(2)).or(z.literal(3)), start: z.string().regex(dateRe), end: z.string().regex(dateRe) }))
    .min(3)
    .parse(raw.terms);

  const year = await insertYear({ label, start_date: startDate, end_date: endDate, is_current: false });
  await upsertTerms(
    terms.map((t) => ({ academic_year_id: year.id as string, number: t.number, start_date: t.start, end_date: t.end })),
  );
  revalidatePath("/admin/parametres");
  return { ok: true, yearId: year.id };
}

export async function makeYearCurrent(yearId: string) {
  await requireAdmin();
  await setCurrentYear(yearId);
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function saveTermDates(raw: { yearId: string; terms: { number: number; start: string; end: string }[] }) {
  await requireAdmin();
  const terms = z
    .array(z.object({ number: z.number().int().min(1).max(3), start: z.string().regex(dateRe), end: z.string().regex(dateRe) }))
    .parse(raw.terms);
  await upsertTerms(terms.map((t) => ({ academic_year_id: raw.yearId, number: t.number, start_date: t.start, end_date: t.end })));
  revalidatePath("/admin/parametres");
  return { ok: true };
}

export async function getTermBoundaries() {
  await requireAdmin();
  return listCurrentTermRange();
}