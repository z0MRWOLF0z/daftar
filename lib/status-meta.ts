import type { AttendanceStatus } from "@/lib/db/types";

export type StatusMeta = { short: string; full: string; pill: string; dot: string };

export const STATUS_META: Record<AttendanceStatus, StatusMeta> = {
  present: {
    short: "Présent",
    full: "Présent(e)",
    pill: "bg-success-soft text-success border-success/40",
    dot: "bg-success",
  },
  absent: {
    short: "Absent",
    full: "Absent(e)",
    pill: "bg-danger-soft text-danger border-danger/40",
    dot: "bg-danger",
  },
  retard: {
    short: "Retard",
    full: "En retard",
    pill: "bg-warning-soft text-warning border-warning/40",
    dot: "bg-warning",
  },
  absent_justifie: {
    short: "Justifié",
    full: "Absent(e) justifié(e)",
    pill: "bg-info-soft text-info border-info/40",
    dot: "bg-info",
  },
};

export function statusLabel(status: AttendanceStatus): string {
  return STATUS_META[status].short;
}