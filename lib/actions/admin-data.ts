"use server";

import { requireAdmin } from "@/lib/auth/admin-session";
import {
  countAdmins,
  getCurrentYear,
  getDayStats,
  getTodayOversight,
  getTermsForYear,
  listActiveDays,
  listAdmins,
  listAllStudents,
  listClasses,
  listExceptions,
  listHolidays,
  listSlots,
  listStudentsByClass,
  listSubjects,
  listTeachers,
  listTimetableEntries,
  listYears,
} from "@/lib/db/queries";
import { minutesSinceMidnight, todayISODate, zonedNow } from "@/lib/time";

function requireYear(year: { id: string | null } | null): string {
  if (!year || !year.id) throw new Error("Année scolaire non configurée.");
  return year.id as string;
}

export async function getAdminDashboardPage() {
  await requireAdmin();
  const now = zonedNow();
  const date = todayISODate();
  const weekday = now.weekday;
  const nowMinutes = minutesSinceMidnight(now);

  const [oversight, stats, teachers, students, classes, subjects] = await Promise.all([
    getTodayOversight(date, weekday, nowMinutes),
    getDayStats(date),
    listTeachers(true),
    listAllStudents(),
    listClasses(),
    listSubjects(),
  ]);

  const minOf = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const missing = oversight.filter((o) => o.state === "manquant");
  const inProgress = oversight.filter((o) => o.state === "en_cours" && nowMinutes >= minOf(o.startTime));
  const later = oversight.filter((o) => o.state === "en_cours" && nowMinutes < minOf(o.startTime));
  const done = oversight.filter((o) => o.state === "realise");

  return {
    dateLabel: now.setLocale("fr-FR").toFormat("cccc d MMMM yyyy"),
    timeLabel: now.toFormat("HH:mm"),
    counts: {
      teachers: teachers.length,
      students: students.filter((s) => s.is_active).length,
      classes: classes.length,
      subjects: subjects.length,
    },
    stats,
    missing,
    inProgress,
    later,
    done,
    total: oversight.length,
  };
}

export async function getTeachersAdminPage() {
  await requireAdmin();
  const teachers = await listTeachers(false);
  return {
    teachers: teachers.map((t) => ({
      id: t.id,
      fullName: t.full_name,
      phone: t.phone,
      isActive: t.is_active,
      createdAt: t.created_at,
      accessKeyDisplay: t.access_key_display ?? null,
    })),
  };
}

export async function getClassesAdminPage() {
  await requireAdmin();
  const classes = await listClasses();
  const students = await listAllStudents();
  const countByClass = new Map<string, number>();
  for (const s of students) {
    if (s.is_active) countByClass.set(s.class_id, (countByClass.get(s.class_id) ?? 0) + 1);
  }
  return {
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      niveau: c.niveau,
      filiere: c.filiere,
      studentCount: countByClass.get(c.id) ?? 0,
    })),
  };
}

export async function getStudentsAdminPage(classId?: string) {
  await requireAdmin();
  const classes = await listClasses();
  const students = classId ? await listStudentsByClass(classId, false) : await listAllStudents();
  const selected = classId ?? "all";
  return {
    classes,
    selected,
    students: students.map((s) => ({
      id: s.id,
      firstName: s.first_name,
      lastName: s.last_name,
      matricule: s.matricule,
      groupLabel: s.group_label,
      classId: s.class_id,
      className: classes.find((c) => c.id === s.class_id)?.name ?? "—",
      isActive: s.is_active,
    })),
  };
}

export async function getTimetableAdminPage() {
  await requireAdmin();
  const year = await getCurrentYear();
  if (!year) {
    return {
      yearId: null,
      entries: [],
      slots: [],
      classes: [],
      subjects: [],
      teachers: [],
      activeDays: {},
    };
  }
  const [, entries, slots, classes, subjects, teachers, activeDays] = await Promise.all([
    year,
    listTimetableEntries(requireYear(year)),
    listSlots(),
    listClasses(),
    listSubjects(),
    listTeachers(true),
    listActiveDays(),
  ]);
  return {
    yearId: year.id as string,
    entries: entries.map((e) => ({
      id: e.id,
      dayOfWeek: e.day_of_week,
      slotId: e.period_slot_id,
      slotLabel: e.slot_label ?? "—",
      slotStart: e.slot_start_time ?? "",
      slotEnd: e.slot_end_time ?? "",
      classId: e.class_id,
      subjectId: e.subject_id,
      teacherId: e.teacher_id,
      className: e.class_name ?? "—",
      subjectName: e.subject_name ?? "—",
      teacherName: e.teacher_full_name ?? "—",
      room: e.room,
      groupLabel: e.group_label,
      isActive: e.is_active,
      validFrom: e.valid_from,
      validUntil: e.valid_until,
    })),
    slots,
    classes,
    subjects,
    teachers,
    activeDays,
  };
}

export async function getExceptionsAdminPage() {
  await requireAdmin();
  const year = await getCurrentYear();
  const [exceptions, slots, classes, subjects, teachers, entries] = await Promise.all([
    listExceptions(),
    listSlots(),
    listClasses(),
    listSubjects(),
    listTeachers(true),
    year ? listTimetableEntries(requireYear(year)) : Promise.resolve([]),
  ]);
  return {
    exceptions: exceptions.map((e) => ({
      id: e.id,
      date: e.date,
      type: e.type,
      reason: e.reason,
      className: e.class_name ?? "—",
      subjectName: e.subject_name ?? "—",
      teacherName: e.teacher_full_name ?? "—",
      replacementTeacherName: e.replacement_teacher_name ?? null,
      periodSlotLabel: e.slot_label ?? "—",
      newRoom: e.new_room,
    })),
    slots,
    classes,
    subjects,
    teachers,
    entries: entries.map((e) => ({
      id: e.id,
      dayOfWeek: e.day_of_week,
      classId: e.class_id,
      slotId: e.period_slot_id,
      slotLabel: e.slot_label ?? "—",
      className: e.class_name ?? "—",
      subjectName: e.subject_name ?? "—",
      teacherName: e.teacher_full_name ?? "—",
    })),
  };
}

export async function getSettingsAdminPage() {
  const s = await requireAdmin();
  const role = s.role;
  const year = await getCurrentYear();
  const terms = year ? await getTermsForYear(requireYear(year)) : [];
  const [years, slots, activeDays, subjects, holidays, admins, adminCount] = await Promise.all([
    listYears(),
    listSlots(),
    listActiveDays(),
    listSubjects(),
    listHolidays(),
    listAdmins(),
    countAdmins(),
  ]);

  return {
    currentRole: role,
    currentYear: year ? { id: year.id, label: year.label } : null,
    years: years.map((y) => ({ id: y.id, label: y.label, isCurrent: y.is_current })),
    terms,
    slots: slots.map((s) => ({
      id: s.id,
      label: s.label,
      startTime: s.start_time,
      endTime: s.end_time,
      isBreak: s.is_break,
      orderIndex: s.order_index,
    })),
    activeDays,
    subjects: subjects.map((s) => ({ id: s.id, name: s.name })),
    holidays: holidays.map((h) => ({
      id: h.id,
      label: h.label,
      startDate: h.start_date,
      endDate: h.end_date,
    })),
    admins: admins.map((a) => ({
      id: a.id,
      fullName: a.full_name,
      email: a.email,
      role: a.role,
      isActive: a.is_active,
    })),
    adminCount,
  };
}

export async function getReportsAdminPage() {
  await requireAdmin();
  const [classes, subjects, teachers, slots] = await Promise.all([
    listClasses(),
    listSubjects(),
    listTeachers(true),
    listSlots(),
  ]);
  return {
    classes: classes.map((c) => ({ id: c.id, name: c.name })),
    subjects: subjects.map((s) => ({ id: s.id, name: s.name })),
    teachers: teachers.map((t) => ({ id: t.id, fullName: t.full_name })),
    slots: slots.filter((s) => !s.is_break).map((s) => ({ id: s.id, label: s.label })),
  };
}