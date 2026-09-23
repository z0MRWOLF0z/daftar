"use client";

import { motion } from "motion/react";
import type { AttendanceStatus } from "@/lib/db/types";
import { STATUS_META } from "@/lib/status-meta";
import { cn } from "@/lib/utils";

const CYCLE: AttendanceStatus[] = ["present", "absent", "retard", "absent_justifie"];

export { STATUS_META };

export function StatusBadge({ status, className }: { status: AttendanceStatus; className?: string }) {
  const def = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        def.pill,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", def.dot)} />
      {def.full}
    </span>
  );
}

export function StatusCycle({
  status,
  onChange,
  disabled,
}: {
  status: AttendanceStatus | null;
  onChange: (s: AttendanceStatus) => void;
  disabled?: boolean;
}) {
  const cycle = () => {
    if (disabled) return;
    const next = status ? CYCLE[(CYCLE.indexOf(status) + 1) % CYCLE.length] : "present";
    onChange(next);
  };

  if (!status) {
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={cycle}
        disabled={disabled}
        aria-label="Non marqué — toucher pour marquer présent"
        className="focus-ring flex h-12 items-center gap-1.5 rounded-xl border border-dashed border-border-strong px-3 text-xs font-medium text-muted hover:bg-surface"
      >
        Non marqué
      </motion.button>
    );
  }

  const def = STATUS_META[status];
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={cycle}
      disabled={disabled}
      aria-label={`${def.full} — toucher pour changer`}
      className={cn(
        "focus-ring flex h-12 min-w-24 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold",
        def.pill,
      )}
    >
      <motion.span
        key={status}
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 24 }}
        className={cn("h-2 w-2 rounded-full", def.dot)}
      />
      {def.short}
    </motion.button>
  );
}