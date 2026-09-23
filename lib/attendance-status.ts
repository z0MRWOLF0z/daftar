import type { AttendanceStatus } from "@/lib/db/types";

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Présent(e)",
  absent: "Absent(e)",
  retard: "En retard",
  absent_justifie: "Absent(e) justifié(e)",
};