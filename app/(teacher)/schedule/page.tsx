import type { Metadata } from "next";
import { getMyTimetable } from "@/lib/actions/teacher";
import { WEEKDAYS_FR } from "@/lib/time";
import { GlassCard } from "@/components/glass/glass-card";
import { DoorOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Emploi du temps — Hodhour",
};

export default async function SchedulePage() {
  const { entries, teacherName } = await getMyTimetable();

  const byDay = new Map<number, typeof entries>();
  for (const e of entries) {
    const list = byDay.get(e.dayOfWeek) ?? [];
    list.push(e);
    byDay.set(e.dayOfWeek, list);
  }

  const hasAny = entries.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs text-muted">Emploi du temps</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">{teacherName}</h1>
      </div>

      {!hasAny && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune séance n'est encore affectée à votre emploi du temps. Contactez l'administration.
        </GlassCard>
      )}

      {[1, 2, 3, 4, 5, 6].map((day) => {
        const dayEntries = byDay.get(day);
        if (!dayEntries || dayEntries.length === 0) return null;
        return (
          <div key={day}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
              {WEEKDAYS_FR[day]}
            </p>
            <div className="flex flex-col gap-2">
              {dayEntries.map((e) => (
                <GlassCard key={e.entryId} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {e.subjectName} — {e.className}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                        <span>
                          {e.startTime}–{e.endTime}
                        </span>
                        {e.room && (
                          <span className="inline-flex items-center gap-1">
                            <DoorOpen className="h-3.5 w-3.5" /> Salle {e.room}
                          </span>
                        )}
                        {e.groupLabel && <span>Groupe {e.groupLabel}</span>}
                      </div>
                    </div>
                    <span
                      className={
                        "shrink-0 text-xs font-medium " + (e.isActive ? "text-success" : "text-muted")
                      }
                    >
                      {e.isActive ? "Actif" : "Inactif"}
                    </span>
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}