// Algorithme 8.1 — « Quelle classe ce professeur a-t-il en ce moment ? »
// Module PURE : pas d'import serveur, horloge et données injectées → testable en isolation.

export interface SlotData {
  id: string;
  label: string;
  startMinutes: number;
  endMinutes: number;
  isBreak: boolean;
  orderIndex: number;
}

export interface EntryData {
  id: string;
  dayOfWeek: number;
  periodSlotId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  room: string | null;
  groupLabel: string | null;
  validFrom: string; // YYYY-MM-DD
  validUntil: string | null; // YYYY-MM-DD
  isActive: boolean;
}

export type ExceptionType = "annulee" | "remplacement" | "salle_changee" | "ajout_exceptionnel";

export interface ExceptionData {
  id: string;
  date: string;
  timetableEntryId: string | null;
  classId: string;
  periodSlotId: string;
  subjectId: string | null;
  type: ExceptionType;
  replacementTeacherId: string | null;
  newRoom: string | null;
  reason: string | null;
}

export interface HolidayData {
  startDate: string;
  endDate: string;
}

export interface NowData {
  date: string; // YYYY-MM-DD in Africa/Tunis
  weekday: number; // 1..7
  minutes: number; // minutes since midnight, float
}

export interface ScheduleInput {
  now: NowData;
  teacherId: string;
  activeDays: number[];
  holidays: HolidayData[];
  slots: SlotData[];
  /** Toutes les entrées actives d'emploi du temps de l'année (tous professeurs). */
  entries: EntryData[];
  /** Exceptions du jour. */
  exceptions: ExceptionData[];
}

export interface ResolvedEntry {
  entryId: string | null;
  teacherId: string;
  classId: string;
  className?: string;
  subjectId: string;
  subjectName?: string;
  slotId: string;
  slotLabel?: string;
  startMinutes: number;
  endMinutes: number;
  room: string | null;
  groupLabel: string | null;
  isReplacement: boolean;
  isAdhoc: boolean;
  exceptionId: string | null;
}

export interface CancelledItem {
  entryId: string | null;
  classId: string;
  className?: string;
  subjectId: string;
  subjectName?: string;
}

export type NoneState = "weekend" | "holiday" | "break" | "outside" | "nosession";

export type CurrentSessionResult =
  | { kind: "current"; entries: ResolvedEntry[] }
  | { kind: "cancelled"; items: CancelledItem[] }
  | { kind: "none"; state: NoneState; currentSlot: SlotData | null; next: ResolvedEntry[] };

function isInHoliday(input: ScheduleInput, date: string): boolean {
  return input.holidays.some((h) => date >= h.startDate && date <= h.endDate);
}

function entryValidOn(e: EntryData, date: string): boolean {
  return e.isActive && e.validFrom <= date && (!e.validUntil || e.validUntil >= date);
}

function slotByName(input: ScheduleInput, slotId: string): SlotData | undefined {
  return input.slots.find((s) => s.id === slotId);
}

function matchException(
  exceptions: ExceptionData[],
  date: string,
  slotId: string,
  entry: EntryData,
): ExceptionData | undefined {
  return exceptions.find(
    (x) =>
      x.date === date &&
      x.periodSlotId === slotId &&
      (x.timetableEntryId === entry.id ||
        (x.timetableEntryId === null && x.classId === entry.classId)),
  );
}

function resolveEntry(e: EntryData, slot: SlotData, ex?: ExceptionData, adhoc = false): ResolvedEntry {
  return {
    entryId: e.id,
    teacherId: e.teacherId,
    classId: e.classId,
    subjectId: e.subjectId,
    slotId: slot.id,
    startMinutes: slot.startMinutes,
    endMinutes: slot.endMinutes,
    room: ex?.type === "salle_changee" ? (ex.newRoom ?? e.room) : e.room,
    groupLabel: e.groupLabel,
    isReplacement: false,
    isAdhoc: adhoc,
    exceptionId: ex?.id ?? null,
  };
}

function resolveAdhoc(ex: ExceptionData, slot: SlotData, fromEntry?: EntryData): ResolvedEntry {
  const e: EntryData =
    fromEntry ??
    ({
      id: `adhoc-${ex.id}`,
      dayOfWeek: 0,
      periodSlotId: slot.id,
      classId: ex.classId,
      subjectId: ex.subjectId ?? "",
      teacherId: ex.replacementTeacherId ?? "",
      room: ex.newRoom,
      groupLabel: null,
      validFrom: ex.date,
      validUntil: ex.date,
      isActive: true,
    } as EntryData);
  return {
    ...resolveEntry(e, slot, ex, true),
    entryId: null,
    isAdhoc: true,
    isReplacement: true,
    exceptionId: ex.id,
  };
}

/**
 * Séances visibles par `teacherId` pendant une séance donnée, exceptions appliquées.
 */
export function visibleEntriesForSlot(
  input: ScheduleInput,
  slot: SlotData,
  date: string,
): { visible: ResolvedEntry[]; cancelled: CancelledItem[] } {
  const base = input.entries.filter(
    (e) => e.dayOfWeek === input.now.weekday && e.periodSlotId === slot.id && entryValidOn(e, date),
  );

  const cancelled: CancelledItem[] = [];
  const visible: ResolvedEntry[] = [];
  const seen = new Set<string>();

  // (a) Les entrées de base du professeur connecté.
  for (const e of base.filter((e) => e.teacherId === input.teacherId)) {
    const ex = matchException(input.exceptions, date, slot.id, e);
    if (!ex) {
      visible.push(resolveEntry(e, slot));
      seen.add(e.id);
      continue;
    }
    switch (ex.type) {
      case "annulee":
        cancelled.push({
          entryId: e.id,
          classId: e.classId,
          subjectId: e.subjectId,
        });
        seen.add(e.id);
        break;
      case "remplacement":
        // Un autre professeur prend la séance → invisible pour ce professeur.
        seen.add(e.id);
        break;
      default:
        visible.push(resolveEntry(e, slot, ex));
        seen.add(e.id);
        break;
    }
  }

  // (b) Exceptions qui confient UNE séance d'autrui à ce professeur.
  for (const ex of input.exceptions) {
    if (ex.date !== date || ex.periodSlotId !== slot.id) continue;
    if (ex.type === "remplacement" && ex.replacementTeacherId === input.teacherId && ex.timetableEntryId) {
      const e = base.find((b) => b.id === ex.timetableEntryId);
      if (e && e.teacherId !== input.teacherId && !seen.has(e.id)) {
        visible.push({ ...resolveEntry(e, slot, ex), isReplacement: true, exceptionId: ex.id });
        seen.add(e.id);
      }
    }
    if (ex.type === "ajout_exceptionnel" && ex.replacementTeacherId === input.teacherId) {
      const fromEntry = ex.timetableEntryId ? base.find((b) => b.id === ex.timetableEntryId) : undefined;
      visible.push(resolveAdhoc(ex, slot, fromEntry));
    }
  }

  return { visible, cancelled };
}

export function computeCurrentSession(input: ScheduleInput): CurrentSessionResult {
  const { date, weekday, minutes } = input.now;

  const none = (state: NoneState, currentSlot: SlotData | null): CurrentSessionResult => ({
    kind: "none",
    state,
    currentSlot,
    next: nextClasses(input),
  });

  // 1. Jour actif ?
  if (!input.activeDays.includes(weekday)) return none("weekend", null);

  // 2. Congé ?
  if (isInHoliday(input, date)) return none("holiday", null);

  // 3. Séance en cours (hors récréation).
  const slot = input.slots.find((s) => !s.isBreak && s.startMinutes <= minutes && minutes < s.endMinutes);

  if (!slot) {
    // Nous sommes peut-être en récréation, ou hors horaires.
    const inBreak = input.slots.some((s) => s.isBreak && s.startMinutes <= minutes && minutes < s.endMinutes);
    const anywhereInDay =
      input.slots.length > 0 &&
      minutes >= Math.min(...input.slots.map((s) => s.startMinutes)) &&
      minutes < Math.max(...input.slots.map((s) => s.endMinutes));
    if (inBreak) return none("break", input.slots.find((s) => s.isBreak && s.startMinutes <= minutes && minutes < s.endMinutes) ?? null);
    if (!anywhereInDay) return none("outside", null);
    return none("nosession", null);
  }

  // 4-6. Entrées + exceptions.
  const { visible, cancelled } = visibleEntriesForSlot(input, slot, date);

  if (visible.length === 0) {
    if (cancelled.length > 0) return { kind: "cancelled", items: cancelled };
    return none("nosession", slot);
  }

  return { kind: "current", entries: visible };
}

/** Prochaines séances du professeur aujourd'hui, triées par heure de début. */
export function nextClasses(input: ScheduleInput): ResolvedEntry[] {
  const { date } = input.now;
  const future: ResolvedEntry[] = [];

  for (const slot of input.slots.filter((s) => !s.isBreak && s.startMinutes > input.now.minutes)) {
    const { visible } = visibleEntriesForSlot(input, slot, date);
    for (const v of visible) future.push(v);
  }

  future.sort((a, b) => a.startMinutes - b.startMinutes);
  return future;
}