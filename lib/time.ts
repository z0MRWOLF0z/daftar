import { DateTime } from "luxon";

export const TUNIS_TZ = "Africa/Tunis";

export function zonedNow(): DateTime {
  return DateTime.now().setZone(TUNIS_TZ);
}

export function todayISODate(): string {
  return zonedNow().toISODate()!;
}

/** Minutes since midnight in Africa/Tunis (float, includes seconds). */
export function minutesSinceMidnight(dt: DateTime): number {
  return dt.hour * 60 + dt.minute + dt.second / 60;
}

/** "HH:mm" (24h) of a stored SQL `time` value. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map((n) => Number(n));
  return (h || 0) * 60 + (m || 0);
}

export function weekdaysFR(day: number): string {
  const names: Record<number, string> = {
    1: "Lundi",
    2: "Mardi",
    3: "Mercredi",
    4: "Jeudi",
    5: "Vendredi",
    6: "Samedi",
    7: "Dimanche",
  };
  return names[day] ?? "";
}

/** Alias lisible pour le raisonnement « jour » (1..7). */
export const weekdayToFR = weekdaysFR;

export function endOfSchoolDay(): Date {
  return zonedNow().set({ hour: 23, minute: 59, second: 59, millisecond: 999 }).toUTC().toJSDate();
}

/** Convertit un nom de jour (1..7) en liste ordonnée de libellés pour tout une semaine. */
export const WEEKDAYS_FR = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function formatSlotTime(time: string): string {
  const [h, m] = time.split(":").map((n) => Number(n));
  return `${String(h).padStart(2, "0")}:${String(m ?? 0).padStart(2, "0")}`;
}

/** "HH:mm" à partir d'un nombre de minutes depuis minuit. */
export function minutesToLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}