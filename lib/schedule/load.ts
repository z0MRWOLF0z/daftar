import "server-only";
import {
  computeCurrentSession,
  type EntryData,
  type ExceptionData,
  type HolidayData,
  type ResolvedEntry,
  type ScheduleInput,
  type SlotData,
} from "./current-session";
import {
  listActiveDays,
  listExceptions,
  listHolidays,
  listSlots,
  listTimetableEntries,
  getCurrentYear,
} from "@/lib/db/queries";
import { zonedNow } from "@/lib/time";

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export type LoadFailureReason = "no-config" | "no-term";

export interface LoadResult {
  ok: boolean;
  failure?: LoadFailureReason;
  input?: ScheduleInput;
}

/** Construit le contexte complet de l'algorithme 8.1 à partir de la base. */
export async function loadScheduleInput(teacherId: string): Promise<LoadResult> {
  const now = zonedNow();
  const today = now.toISODate()!;

  const [year, holidays, slotsRaw, activeDaysRows] = await Promise.all([
    getCurrentYear().catch(() => null),
    listHolidays().catch(() => null),
    listSlots().catch(() => null),
    listActiveDays().catch(() => null),
  ]);

  if (!year || !holidays || !slotsRaw || !activeDaysRows) {
    return { ok: false, failure: "no-config" };
  }

  const slots: SlotData[] = slotsRaw.map((s) => ({
    id: s.id,
    label: s.label,
    startMinutes: toMinutes(s.start_time),
    endMinutes: toMinutes(s.end_time),
    isBreak: s.is_break,
    orderIndex: s.order_index,
  }));

  const entriesRaw = await listTimetableEntries(year.id as string);
  const entries: EntryData[] = entriesRaw.map((r) => ({
    id: r.id,
    dayOfWeek: r.day_of_week,
    periodSlotId: r.period_slot_id,
    classId: r.class_id,
    subjectId: r.subject_id,
    teacherId: r.teacher_id,
    room: r.room,
    groupLabel: r.group_label,
    validFrom: r.valid_from,
    validUntil: r.valid_until,
    isActive: r.is_active,
  }));

  const exceptions: ExceptionData[] = (await listExceptions(today, today)).map((x) => ({
    id: x.id,
    date: x.date,
    timetableEntryId: x.timetable_entry_id,
    classId: x.class_id,
    periodSlotId: x.period_slot_id,
    subjectId: x.subject_id,
    type: x.type as ExceptionData["type"],
    replacementTeacherId: x.replacement_teacher_id,
    newRoom: x.new_room,
    reason: x.reason,
  }));

  const input: ScheduleInput = {
    now: {
      date: today,
      weekday: now.weekday,
      minutes: now.hour * 60 + now.minute + now.second / 60,
    },
    teacherId,
    activeDays: [1, 2, 3, 4, 5, 6, 7].filter((d) => activeDaysRows[d]),
    holidays: holidays.map((h) => ({ startDate: h.start_date, endDate: h.end_date })),
    slots,
    entries,
    exceptions,
  };

  return { ok: true, input };
}

export { computeCurrentSession };
export type { EntryData, ExceptionData, ResolvedEntry, ScheduleInput, SlotData };