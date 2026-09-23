// Typed Supabase schema passed as the generic to createClient<Database>.
//
// Rows are the hand-authored interfaces from ./types (the project's documented
// "hand-typed domain types" decision). Insert/Update are deliberately
// permissive (Partial<Row>) because generated/defaulted columns cannot be
// reliably derived from the hand-typed Row interfaces without the SQL DDL;
// this keeps all existing insert/update literals valid while giving select()
// fully-typed rows — eliminating the never/unknown cascade that otherwise
// collapses the entire query layer.
//
// Relationships mirror what the Supabase CLI would generate: they give the
// type-level relationship parser the metadata it needs to type embedded
// selects (e.g. `class:classes(name)`) and reverse-joins. Empty arrays here
// collapse every embedded select to `never`.

import type {
  AcademicYearRow,
  ActiveDayRow,
  AdminRow,
  AttendanceRecordRow,
  AttendanceSessionRow,
  AuditLogRow,
  ClassRow,
  PeriodSlotRow,
  ScheduleExceptionRow,
  SchoolHolidayRow,
  StudentRow,
  SubjectRow,
  TeacherRow,
  TermRow,
  TimetableEntryRow,
} from "./types";

export interface Database {
  public: {
    Tables: {
      admins: {
        Row: AdminRow;
        Insert: Partial<AdminRow>;
        Update: Partial<AdminRow>;
        Relationships: [];
      };
      teachers: {
        Row: TeacherRow;
        Insert: Partial<TeacherRow>;
        Update: Partial<TeacherRow>;
        Relationships: [];
      };
      students: {
        Row: StudentRow;
        Insert: Partial<StudentRow>;
        Update: Partial<StudentRow>;
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey";
            columns: ["class_id"];
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
        ];
      };
      classes: {
        Row: ClassRow;
        Insert: Partial<ClassRow>;
        Update: Partial<ClassRow>;
        Relationships: [
          {
            foreignKeyName: "classes_academic_year_id_fkey";
            columns: ["academic_year_id"];
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
        ];
      };
      academic_years: {
        Row: AcademicYearRow;
        Insert: Partial<AcademicYearRow>;
        Update: Partial<AcademicYearRow>;
        Relationships: [];
      };
      terms: {
        Row: TermRow;
        Insert: Partial<TermRow>;
        Update: Partial<TermRow>;
        Relationships: [
          {
            foreignKeyName: "terms_academic_year_id_fkey";
            columns: ["academic_year_id"];
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: SubjectRow;
        Insert: Partial<SubjectRow>;
        Update: Partial<SubjectRow>;
        Relationships: [];
      };
      period_slots: {
        Row: PeriodSlotRow;
        Insert: Partial<PeriodSlotRow>;
        Update: Partial<PeriodSlotRow>;
        Relationships: [];
      };
      active_days: {
        Row: ActiveDayRow;
        Insert: Partial<ActiveDayRow>;
        Update: Partial<ActiveDayRow>;
        Relationships: [];
      };
      timetable_entries: {
        Row: TimetableEntryRow;
        Insert: Partial<TimetableEntryRow>;
        Update: Partial<TimetableEntryRow>;
        Relationships: [
          {
            foreignKeyName: "timetable_entries_academic_year_id_fkey";
            columns: ["academic_year_id"];
            referencedRelation: "academic_years";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_period_slot_id_fkey";
            columns: ["period_slot_id"];
            referencedRelation: "period_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_class_id_fkey";
            columns: ["class_id"];
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_subject_id_fkey";
            columns: ["subject_id"];
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_teacher_id_fkey";
            columns: ["teacher_id"];
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
        ];
      };
      schedule_exceptions: {
        Row: ScheduleExceptionRow;
        Insert: Partial<ScheduleExceptionRow>;
        Update: Partial<ScheduleExceptionRow>;
        Relationships: [
          {
            foreignKeyName: "schedule_exceptions_timetable_entry_id_fkey";
            columns: ["timetable_entry_id"];
            referencedRelation: "timetable_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "schedule_exceptions_class_id_fkey";
            columns: ["class_id"];
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "schedule_exceptions_period_slot_id_fkey";
            columns: ["period_slot_id"];
            referencedRelation: "period_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "schedule_exceptions_subject_id_fkey";
            columns: ["subject_id"];
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "schedule_exceptions_replacement_teacher_id_fkey";
            columns: ["replacement_teacher_id"];
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
        ];
      };
      school_holidays: {
        Row: SchoolHolidayRow;
        Insert: Partial<SchoolHolidayRow>;
        Update: Partial<SchoolHolidayRow>;
        Relationships: [];
      };
      attendance_sessions: {
        Row: AttendanceSessionRow;
        Insert: Partial<AttendanceSessionRow>;
        Update: Partial<AttendanceSessionRow>;
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_timetable_entry_id_fkey";
            columns: ["timetable_entry_id"];
            referencedRelation: "timetable_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_class_id_fkey";
            columns: ["class_id"];
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_subject_id_fkey";
            columns: ["subject_id"];
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_period_slot_id_fkey";
            columns: ["period_slot_id"];
            referencedRelation: "period_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_teacher_id_fkey";
            columns: ["teacher_id"];
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_term_id_fkey";
            columns: ["term_id"];
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_records: {
        Row: AttendanceRecordRow;
        Insert: Partial<AttendanceRecordRow>;
        Update: Partial<AttendanceRecordRow>;
        Relationships: [
          {
            foreignKeyName: "attendance_records_session_id_fkey";
            columns: ["session_id"];
            referencedRelation: "attendance_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: AuditLogRow;
        Insert: Partial<AuditLogRow>;
        Update: Partial<AuditLogRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}