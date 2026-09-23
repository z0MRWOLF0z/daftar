// Domain types mirroring the SQL schema in /supabase/migrations.

export type AdminRole = "super_admin" | "admin";

export type AdminRow = {
  id: string;
  full_name: string;
  email: string;
  role: AdminRole;
  password_hash: string;
  is_active: boolean;
  created_at: string;
};

export type TeacherRow = {
  id: string;
  full_name: string;
  access_key_hash: string;
  access_key_display: string;
  phone: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
};

export type AcademicYearRow = {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
};

export type TermRow = {
  id: string;
  academic_year_id: string;
  number: 1 | 2 | 3;
  start_date: string;
  end_date: string;
};

export type SubjectRow = {
  id: string;
  name: string;
};

export type ClassRow = {
  id: string;
  name: string;
  niveau: string;
  filiere: string | null;
  academic_year_id: string;
};

export type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  matricule: string | null;
  class_id: string;
  group_label: string | null;
  is_active: boolean;
};

export type PeriodSlotRow = {
  id: string;
  label: string;
  start_time: string;
  end_time: string;
  order_index: number;
  is_break: boolean;
};

export type ActiveDayRow = {
  day_of_week: number;
  is_active: boolean;
};

export type TimetableEntryRow = {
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
};

export type ScheduleExceptionType =
  | "annulee"
  | "remplacement"
  | "salle_changee"
  | "ajout_exceptionnel";

export type ScheduleExceptionRow = {
  id: string;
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
  created_at: string;
}

export type SchoolHolidayRow = {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
}

export type AttendanceStatus = "present" | "absent" | "retard" | "absent_justifie";

export type SessionStatus = "ouverte" | "soumise" | "modifiee_admin";

export type AttendanceSessionRow = {
  id: string;
  timetable_entry_id: string | null;
  class_id: string;
  subject_id: string;
  period_slot_id: string;
  teacher_id: string;
  date: string;
  term_id: string;
  status: SessionStatus;
  submitted_at: string | null;
  submitted_by: string | null;
}

export type AttendanceRecordRow = {
  id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  note: string | null;
  marked_at: string;
}

export type AuditLogRow = {
  id: string;
  actor_type: "admin" | "teacher";
  actor_id: string;
  action: string;
  target_table: string | null;
  target_id: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

/** Typed helper to unwrap a Supabase query result.
 *
 * Accepts either a resolved `{ data, error }` object or a not-yet-awaited
 * PostgREST builder (a thenable). Builders are awaited internally so the
 * caller never has to remember to `await` before unwrapping. */
export async function unwrap<T>(
  res:
    | { data: T | null; error: { message: string } | null }
    | PromiseLike<{ data: T | null; error: { message: string } | null }>,
  label: string,
): Promise<T> {
  const r = await res;
  if (r.error) throw new Error(`${label} : ${r.error.message}`);
  if (r.data === null || r.data === undefined) throw new Error(`${label} : résultat vide`);
  return r.data;
}
