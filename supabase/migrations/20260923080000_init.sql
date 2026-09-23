-- Initial schema for Hodhour (registre).
-- Hand-authored from lib/db/database.ts + lib/db/types.ts (the project's
-- domain model). All ids are client-generated-free: they default server-side.

-- ------------------------------------------------------------------- admins

create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  role text not null default 'admin' check (role in ('super_admin', 'admin')),
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ teachers

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  access_key_hash text not null,
  access_key_display text not null unique,
  phone text,
  is_active boolean not null default true,
  created_by uuid not null references public.admins(id),
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------- years & terms

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false
);

create table if not exists public.terms (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id),
  number smallint not null check (number between 1 and 3),
  start_date date not null,
  end_date date not null,
  unique (academic_year_id, number)
);

-- ---------------------------------------------------------------- subjects

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

-- ------------------------------------------------------------------ classes

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  niveau text not null check (niveau in ('1ère', '2ème', '3ème', '4ème')),
  filiere text,
  academic_year_id uuid not null references public.academic_years(id)
);

-- ----------------------------------------------------------------- students

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  matricule text,
  class_id uuid not null references public.classes(id),
  group_label text,
  is_active boolean not null default true
);

create index if not exists students_class_id_idx on public.students (class_id);

-- --------------------------------------------------------------- period slots

create table if not exists public.period_slots (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  start_time time not null,
  end_time time not null,
  order_index integer not null,
  is_break boolean not null default false
);

-- ---------------------------------------------------------------- active days

create table if not exists public.active_days (
  day_of_week smallint primary key check (day_of_week between 1 and 7),
  is_active boolean not null default false
);

-- ---------------------------------------------------------- timetable entries

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id),
  day_of_week integer not null check (day_of_week between 1 and 7),
  period_slot_id uuid not null references public.period_slots(id),
  class_id uuid not null references public.classes(id),
  subject_id uuid not null references public.subjects(id),
  teacher_id uuid not null references public.teachers(id),
  room text,
  group_label text,
  valid_from date not null,
  valid_until date,
  is_active boolean not null default true
);

create index if not exists timetable_entries_year_day_idx
  on public.timetable_entries (academic_year_id, day_of_week);

-- -------------------------------------------------------- schedule exceptions

create table if not exists public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  timetable_entry_id uuid references public.timetable_entries(id),
  class_id uuid not null references public.classes(id),
  period_slot_id uuid not null references public.period_slots(id),
  subject_id uuid references public.subjects(id),
  type text not null check (type in ('annulee', 'remplacement', 'salle_changee', 'ajout_exceptionnel')),
  replacement_teacher_id uuid references public.teachers(id),
  new_room text,
  reason text,
  created_by uuid not null references public.admins(id),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------ school holidays

create table if not exists public.school_holidays (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  start_date date not null,
  end_date date not null
);

-- ------------------------------------------------------- attendance sessions

create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  timetable_entry_id uuid references public.timetable_entries(id),
  class_id uuid not null references public.classes(id),
  subject_id uuid not null references public.subjects(id),
  period_slot_id uuid not null references public.period_slots(id),
  teacher_id uuid not null references public.teachers(id),
  date date not null,
  term_id uuid not null references public.terms(id),
  status text not null default 'ouverte' check (status in ('ouverte', 'soumise', 'modifiee_admin')),
  submitted_at timestamptz,
  submitted_by uuid references public.teachers(id),
  unique (class_id, subject_id, period_slot_id, date)
);

-- ------------------------------------------------------- attendance records

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id uuid not null references public.students(id),
  status text not null check (status in ('present', 'absent', 'retard', 'absent_justifie')),
  note text,
  marked_at timestamptz not null default now(),
  unique (session_id, student_id)
);

-- ----------------------------------------------------------------- audit log

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null check (actor_type in ('admin', 'teacher')),
  actor_id text not null,
  action text not null,
  target_table text,
  target_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_at_idx on public.audit_log (created_at);