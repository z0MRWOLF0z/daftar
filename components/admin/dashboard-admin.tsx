"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  Clock3,
  DoorOpen,
  FileWarning,
  PlayCircle,
  UserRound,
  Users,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  CalendarClock,
} from "lucide-react";
import type { getAdminDashboardPage } from "@/lib/actions/admin-data";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { cn } from "@/lib/utils";

type DashboardData = Awaited<ReturnType<typeof getAdminDashboardPage>>;

export function AdminDashboard({ data }: { data: DashboardData }) {
  const { stats, counts, missing, inProgress, later, done, total } = data;
  const startedSession = inProgress.length;
  const missingCount = missing.length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-muted">{data.dateLabel}</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
          Tableau de bord <span className="ml-1 text-base font-medium text-muted">· {data.timeLabel}</span>
        </h1>
      </div>

      {/* Points clés */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard icon={<CheckCircle2 className="h-5 w-5" />} label="Taux de présence" value={`${stats.rate}%`} accent="text-success" />
        <KpiCard icon={<Users className="h-5 w-5" />} label="Séances soumises" value={`${stats.submitted}/${stats.sessions}`} accent="text-info" />
        <KpiCard
          icon={<FileWarning className="h-5 w-5" />}
          label="Séances manquées"
          value={`${missingCount}`}
          accent={missingCount > 0 ? "text-danger" : "text-success"}
        />
        <KpiCard icon={<Clock3 className="h-5 w-5" />} label="Séances en cours" value={`${startedSession}`} accent="text-warning" />
      </div>

      {/* Effectifs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniKpi icon={<UserRound />} label="Enseignants" value={counts.teachers} />
        <MiniKpi icon={<GraduationCap />} label="Élèves" value={counts.students} />
        <MiniKpi icon={<Users />} label="Classes" value={counts.classes} />
        <MiniKpi icon={<BookOpen />} label="Matières" value={counts.subjects} />
      </div>

      {/* Barre de taux du jour */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Présence du jour</span>
          <span className="text-muted">
            {stats.present} Présents · {stats.absent} Absents · {stats.retard} Retards · {stats.justifie} Justifiés
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-success to-emerald-400"
            initial={{ width: 0 }}
            animate={{ width: `${stats.rate}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </div>
      </GlassCard>

      {/* Supervision du jour */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
          Supervision du jour ({total} séances prévues)
        </p>

        {inProgress.length > 0 && (
          <SectionRows title="En cours" tone="info" rows={inProgress} />
        )}
        {later.length > 0 && <SectionRows title="À venir" tone="muted" rows={later} />}
        {missing.length > 0 && <SectionRows title="Manquées / non soumises" tone="danger" rows={missing} />}
        {done.length > 0 && (
          <p className="mt-2 text-xs text-success">
            {done.length} séance{done.length > 1 ? "s" : ""} soumise{done.length > 1 ? "s" : ""} aujourd'hui.
          </p>
        )}
        {total === 0 && (
          <GlassCard className="p-6 text-center text-sm text-muted">
            Aucune séance prévue aujourd'hui selon l'emploi du temps.
          </GlassCard>
        )}
      </div>
    </div>
  );
}

function SectionRows({
  title,
  tone,
  rows,
}: {
  title: string;
  tone: "info" | "danger" | "muted";
  rows: DashboardData["missing"];
}) {
  const toneCls =
    tone === "danger"
      ? "border-l-danger"
      : tone === "info"
        ? "border-l-warning"
        : "border-l-border-strong";
  return (
    <div className="mt-3">
      <p className={cn("text-xs font-semibold uppercase tracking-wider text-muted")}>{title}</p>
      <div className="mt-2 flex flex-col gap-2">
        {rows.map((r) => (
          <GlassCard key={`${r.entryId}-${r.slotId}`} className={cn("border-l-2 px-4 py-3", toneCls)}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {r.className} · {r.subjectName}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" /> {r.startTime}–{r.endTime}
                  </span>
                  <span>
                    Séance {r.slotLabel} · {r.teacherName}
                  </span>
                  {r.room && (
                    <span className="inline-flex items-center gap-1">
                      <DoorOpen className="h-3.5 w-3.5" /> Salle {r.room}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {r.state === "en_cours" && r.sessionStatus !== "soumise" && (
                  <span className="rounded-full border border-warning/40 bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning">
                    En cours
                  </span>
                )}
                {r.state === "manquant" && (
                  <span className="rounded-full border border-danger/40 bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">
                    {r.sessionStatus === null ? "Non ouverte" : "Brouillon"}
                  </span>
                )}
                {r.sessionId && (
                  <Link href={`/admin/seances/${r.sessionId}`}>
                    <GlassButton size="sm" variant="outline">
                      <PlayCircle className="h-4 w-4" /> Ouvrir
                      <ArrowRight className="hidden h-4 w-4 md:block" />
                    </GlassButton>
                  </Link>
                )}
                {!r.sessionId && r.state === "manquant" && (
                  <span className="text-[11px] text-muted">Aucune séance créée</span>
                )}
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <GlassCard className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">{label}</p>
        <span className="text-muted">{icon}</span>
      </div>
      <p className={cn("mt-1 font-display text-2xl font-bold", accent)}>{value}</p>
    </GlassCard>
  );
}

function MiniKpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <GlassCard className="flex items-center gap-3 p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-accent">
        {icon}
      </span>
      <div>
        <p className="font-display text-xl font-bold leading-none">{value}</p>
        <p className="mt-1 text-[11px] text-muted">{label}</p>
      </div>
    </GlassCard>
  );
}