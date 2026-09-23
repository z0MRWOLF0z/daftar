"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarCheck,
  CalendarX2,
  ClipboardX,
  Coffee,
  DoorOpen,
  MoonStar,
  Palmtree,
  RefreshCw,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { getDashboardView, openSessionFromEntry, type DashboardView } from "@/lib/actions/teacher";
import { minutesToLabel } from "@/lib/time";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { SessionBadge } from "@/components/session/session-screen";

export function TeacherDashboard({ initial }: { initial: DashboardView }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const busy = useRef(false);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const next = await getDashboardView();
        setView(next as DashboardView);
      } catch {
        // silencieux : on réessaiera au prochain tour
      } finally {
        busy.current = false;
      }
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!view.ok) {
    return (
      <GlassCard className="p-6 text-center">
        <p className="font-display text-lg font-bold">Aucune séance en cours</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{view.message}</p>
      </GlassCard>
    );
  }

  const result = view.result;

  async function openEntry(entryId: string) {
    const res = await openSessionFromEntry(entryId);
    if (res.ok && res.sessionId) {
      router.push(`/session/${res.sessionId}`);
    } else {
      toast.error(res.message ?? "Impossible d'ouvrir la séance.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* En-tête */}
      <div>
        <p className="text-xs text-muted">{view.dayName} {view.dateLabel}</p>
        <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
          Bonjour, {view.teacherName.split(" ")[0]}
          <span className="text-sm font-medium text-muted">· {view.timeLabel}</span>
        </h1>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted/70">
          <RefreshCw className="h-3 w-3" /> Actualisation automatique chaque minute.
        </p>
      </div>

      {/* Séance en cours */}
      {result.kind === "current" && (
        <motion.div
          key="current"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="flex flex-col gap-3"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Séance{result.entries.length > 1 ? "s" : ""} en cours
          </p>
          {result.entries.map((entry) => {
            const session = view.sessions.find((s) => s.entryId === entry.entryId);
            return (
              <GlassCard key={entry.entryId ?? entry.exceptionId ?? "adhoc"} className="overflow-hidden">
                <div className="flex items-start justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-display text-lg font-bold">
                      {session?.className ?? entry.className ?? "—"}
                    </p>
                    <p className="text-sm text-accent">{session?.subjectName ?? entry.subjectName ?? "—"}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>
                        {minutesToLabel(entry.startMinutes)}–{minutesToLabel(entry.endMinutes)}
                      </span>
                      {entry.room && (
                        <span className="inline-flex items-center gap-1">
                          <DoorOpen className="h-3.5 w-3.5" /> Salle {entry.room}
                        </span>
                      )}
                      {entry.isReplacement && (
                        <span className="rounded-full border border-info/40 bg-info-soft px-2 py-0.5 text-[11px] font-semibold text-info">
                          Remplacement
                        </span>
                      )}
                      {entry.isAdhoc && (
                        <span className="rounded-full border border-success/40 bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                          Ajout exceptionnel
                        </span>
                      )}
                    </div>
                  </div>
                  {session && (
                    <div className="flex flex-col items-end gap-2">
                      <SessionBadge status={session.sessionStatus} submitted={session.finalized} />
                      <GlassButton
                        size="sm"
                        variant={session.sessionStatus === "soumise" ? "outline" : "primary"}
                        onClick={() => router.push(`/session/${session.sessionId}`)}
                      >
                        {session.sessionStatus === "soumise" ? "Voir l'appel" : "Faire l'appel"}
                        <ArrowRight className="h-4 w-4" />
                      </GlassButton>
                    </div>
                  )}
                  {!session && (
                    <GlassButton
                      size="sm"
                      variant="outline"
                      onClick={() => entry.entryId && openEntry(entry.entryId)}
                    >
                      Ouvrir la séance
                    </GlassButton>
                  )}
                </div>
                {session && session.roster.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 border-t border-border/60 px-5 py-3">
                    <MiniStat label="Effectif" value={session.roster.length} icon={<Users className="h-3.5 w-3.5" />} />
                    <MiniStat
                      label="Présents"
                      value={session.roster.filter((r) => r.status === "present").length}
                      icon={<span className="h-2 w-2 rounded-full bg-success" />}
                    />
                    <MiniStat
                      label="Non marqués"
                      value={session.roster.filter((r) => !r.status).length}
                      icon={<span className="h-2 w-2 rounded-full bg-border-strong" />}
                    />
                  </div>
                )}
              </GlassCard>
            );
          })}
        </motion.div>
      )}

      {result.kind === "cancelled" && (
        <GlassCard className="p-6">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <CalendarX2 className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-lg font-bold">Séance annulée</p>
              <p className="mt-1 text-sm text-muted">
                Votre séance de ce créneau a été annulée
                {result.items.length === 1
                  ? ` (${result.items[0].className ?? "—"})`
                  : ` : ${result.items.map((i) => i.className ?? "—").join(", ")}`}
                . Aucune saisie n'est attendue.
              </p>
            </div>
          </div>
        </GlassCard>
      )}

      {result.kind === "none" && <NoneState state={result.state} />}

      {/* Prochaines séances */}
      {result.kind === "none" && result.next.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            À venir aujourd'hui
          </p>
          <div className="flex flex-col gap-2">
            {result.next.map((entry) => (
              <GlassCard
                key={entry.entryId ?? entry.exceptionId ?? entry.subjectId}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {entry.className ?? "—"} · {entry.subjectName ?? "—"}
                  </p>
                  <p className="text-xs text-muted">
                    {minutesToLabel(entry.startMinutes)}–{minutesToLabel(entry.endMinutes)}
                    {entry.room ? ` · Salle ${entry.room}` : ""}
                  </p>
                </div>
                <GlassButton size="sm" variant="outline" onClick={() => entry.entryId && openEntry(entry.entryId)}>
                  Ouvrir
                </GlassButton>
              </GlassCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface px-3 py-2">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted">
        {icon}
        {label}
      </div>
      <p className="mt-0.5 font-display text-lg font-bold">{value}</p>
    </div>
  );
}

function NoneState({ state }: { state: "weekend" | "holiday" | "break" | "outside" | "nosession" }) {
  const config: Record<typeof state, { icon: React.ReactNode; title: string; text: string }> = {
    weekend: {
      icon: <CalendarX2 />,
      title: "C'est le week-end",
      text: "L'établissement est fermé. Reposez-vous bien !",
    },
    holiday: {
      icon: <Palmtree />,
      title: "Jours de congé",
      text: "Vacances ou jour férié : aucune séance aujourd'hui.",
    },
    break: {
      icon: <Coffee />,
      title: "Récréation",
      text: "Pause entre deux séances.",
    },
    outside: {
      icon: <MoonStar />,
      title: "Aucune séance",
      text: "Vous n'avez pas de séance à cette heure.",
    },
    nosession: {
      icon: <ClipboardX />,
      title: "Aucune séance",
      text: "Aucune séance n'est prévue pour ce créneau.",
    },
  };
  const c = config[state];
  return (
    <GlassCard className="p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-accent">
          {c.icon}
        </span>
        <div>
          <p className="font-display text-lg font-bold">{c.title}</p>
          <p className="mt-1 text-sm text-muted">{c.text}</p>
        </div>
      </div>
    </GlassCard>
  );
}