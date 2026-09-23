"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Check,
  CheckCheck,
  DoorOpen,
  Save,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { AttendanceStatus } from "@/lib/db/types";
import { saveAttendance, type SaveResult } from "@/lib/actions/attendance";
import type { SessionScreenData } from "@/lib/actions/session";
import { statusLabel, STATUS_META } from "@/lib/status-meta";
import { StatusCycle } from "@/components/glass/status-pill";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { cn, formatDateFR } from "@/lib/utils";

type StatusMap = Record<string, AttendanceStatus | null>;

export function SessionScreen({ data }: { data: SessionScreenData }) {
  const router = useRouter();
  const [statuses, setStatuses] = useState<StatusMap>(() => {
    const map: StatusMap = {};
    for (const r of data.roster) map[r.student.id] = r.status;
    return map;
  });
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState(data.submitted);

  const counters = useMemo(() => {
    const c = { present: 0, absent: 0, retard: 0, absent_justifie: 0, unmarked: 0 };
    for (const r of data.roster) {
      const s = statuses[r.student.id];
      if (!s) c.unmarked += 1;
      else c[s] += 1;
    }
    return c;
  }, [statuses, data.roster]);

  const setStatus = (studentId: string, s: AttendanceStatus) =>
    setStatuses((prev) => ({ ...prev, [studentId]: s }));

  const markAllPresent = () => {
    const next: StatusMap = {};
    for (const r of data.roster) {
      next[r.student.id] = statuses[r.student.id] ?? "present";
    }
    setStatuses(next);
    toast.success("Tout le monde est marqué présent.");
  };

  async function persist(submit: boolean, confirmUnmarked = false) {
    setSaving(submit ? "submit" : "draft");
    const res: SaveResult = await saveAttendance({
      sessionId: data.view.id,
      statuses,
      submit,
      confirmUnmarked,
    });
    setSaving(null);

    if (!res.ok) {
      if (res.code === "UNMARKED") {
        setConfirmOpen(true);
        return;
      }
      if (res.code === "AUTH") {
        toast.error("Session expirée. Reconnectez-vous.");
        router.push(data.mode === "admin" ? "/admin/login" : "/login");
        return;
      }
      toast.error(res.message ?? "Enregistrement impossible.");
      return;
    }

    if (res.status === "modifiee_admin") {
      toast.success("Modifications enregistrées et séance marquée « modifiée par l'administration ».");
    } else if (submit) {
      toast.success("Appel soumis avec succès.");
    } else {
      toast.success("Brouillon enregistré.");
    }
    setSubmitted(true);
  }

  const dateLabel = formatDateFR(data.view.date);
  const showAdminBanner = data.mode === "admin" && data.submitted;

  return (
    <div className="flex min-h-[calc(100dvh-88px)] flex-col gap-4">
      {/* En-tête séance */}
      <GlassCard className="overflow-hidden">
        <div className="border-b border-border/60 bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-cyan-500/10 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold leading-tight">{data.view.class_name}</p>
              <p className="mt-0.5 text-sm font-medium text-accent">{data.view.subject_name}</p>
            </div>
            <SessionBadge
              status={data.view.status === "modifiee_admin" ? "modifiee_admin" : data.view.status}
              submitted={submitted}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5" /> {dateLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5" />
              {data.view.slot_label ?? "—"} ({data.view.slot_start_time ?? "?"}–{data.view.slot_end_time ?? "?"})
            </span>
            {data.view.room && (
              <span className="inline-flex items-center gap-1">
                <DoorOpen className="h-3.5 w-3.5" /> Salle {data.view.room}
              </span>
            )}
            {data.view.group_label && (
              <span className="rounded-full bg-surface px-2 py-0.5">Groupe {data.view.group_label}</span>
            )}
            <span className="ml-auto inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {data.roster.length} élèves
            </span>
          </div>
        </div>

        {showAdminBanner && (
          <div className="flex items-center gap-2 bg-warning-soft/60 px-5 py-2.5 text-xs font-medium text-warning">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Séance soumise — toute modification sera tracée comme « modifiée par l'administration ».
          </div>
        )}
        {data.mode === "teacher" && !data.editable && (
          <div className="flex items-center gap-2 bg-surface px-5 py-2.5 text-xs text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Lecture seule : seule l'administration peut modifier une séance après le jour même.
          </div>
        )}
      </GlassCard>

      {/* Compteurs + tout-marquer */}
      <div className="flex items-center justify-between gap-3">
        <CounterChips counters={counters} />
        {data.editable && (
          <GlassButton variant="outline" size="sm" onClick={markAllPresent}>
            <CheckCheck className="h-4 w-4" />
            Tout marquer présent
          </GlassButton>
        )}
      </div>

      {/* Liste des élèves */}
      <ul className="flex flex-col gap-2">
        {data.roster.map((item, i) => {
          const s = statuses[item.student.id];
          return (
            <li key={item.student.id}>
              <RosterRow
                index={i + 1}
                name={[item.student.last_name, item.student.first_name].filter(Boolean).join(" ")}
                matricule={item.student.matricule}
                status={s}
                editable={data.editable}
                onChange={(next) => setStatus(item.student.id, next)}
              />
            </li>
          );
        })}
      </ul>

      {/* Barre d'actions fixe */}
      {data.editable && (
        <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-2xl">
          <div className="glass-strong flex flex-col gap-2 rounded-2xl p-3">
            <div className="flex items-center justify-between text-[11px] text-muted">
              <span className="inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5 text-success" />
                {counters.present} présent{counters.present > 1 ? "s" : ""}
              </span>
              <span>{counters.unmarked} non marqué{counters.unmarked > 1 ? "s" : ""}</span>
            </div>
            {submitted ? (
              <GlassButton loading={saving === "draft"} onClick={() => persist(false)}>
                <Save className="h-4 w-4" />
                Enregistrer les modifications
              </GlassButton>
            ) : (
              <div className="flex gap-2">
                <GlassButton
                  variant="secondary"
                  className="flex-1"
                  loading={saving === "draft"}
                  onClick={() => persist(false)}
                >
                  <Save className="h-4 w-4" />
                  Brouillon
                </GlassButton>
                <GlassButton
                  className="flex-[1.5]"
                  loading={saving === "submit"}
                  onClick={() => persist(true)}
                >
                  <CheckCheck className="h-4 w-4" />
                  Soumettre l'appel
                </GlassButton>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        count={counters.unmarked}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void persist(true, true);
        }}
      />
    </div>
  );
}

export function SessionBadge({
  status,
  submitted,
}: {
  status: string | "modifiee_admin";
  submitted?: boolean;
}) {
  if (status === "modifiee_admin") {
    return (
      <span className="rounded-full border border-warning/40 bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning">
        Modifiée par l'admin
      </span>
    );
  }
  if (submitted || status === "soumise") {
    return (
      <span className="rounded-full border border-success/40 bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
        Soumise
      </span>
    );
  }
  return (
    <span className="rounded-full border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-muted">
      Brouillon
    </span>
  );
}

function CounterChips({ counters }: { counters: { present: number; absent: number; retard: number; absent_justifie: number; unmarked: number } }) {
  const chips = [
    { key: "present" as const, label: "Présents", cls: "text-success" },
    { key: "absent" as const, label: "Absents", cls: "text-danger" },
    { key: "retard" as const, label: "Retards", cls: "text-warning" },
    { key: "absent_justifie" as const, label: "Justifiés", cls: "text-info" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <span
          key={c.key}
          className={cn("rounded-full bg-surface px-2 py-1 text-[11px] font-medium", c.cls)}
        >
          {counters[c.key]} {c.label}
        </span>
      ))}
      {counters.unmarked > 0 && (
        <span className="rounded-full border border-dashed border-border-strong px-2 py-1 text-[11px] text-muted">
          {counters.unmarked} non marqués
        </span>
      )}
    </div>
  );
}

function RosterRow({
  index,
  name,
  matricule,
  status,
  editable,
  onChange,
}: {
  index: number;
  name: string;
  matricule: string | null;
  status: AttendanceStatus | null;
  editable?: boolean;
  onChange: (s: AttendanceStatus) => void;
}) {
  const meta = status ? STATUS_META[status] : null;
  return (
    <div className="glass flex items-center gap-3 rounded-2xl px-3 py-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-semibold text-muted">
        {index}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        {matricule && <p className="text-[11px] text-muted/80">{matricule}</p>}
      </div>
      {editable ? (
        <StatusCycle status={status} onChange={onChange} />
      ) : (
        <span
          className={cn(
            "inline-flex h-12 min-w-24 items-center justify-center rounded-xl border px-3 text-xs font-semibold",
            meta ? meta.pill : "border-border-strong bg-surface text-muted",
          )}
        >
          {status ? statusLabel(status) : "Non marqué"}
        </span>
      )}
    </div>
  );
}

function ConfirmDialog({
  open,
  count,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  count: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-strong w-full max-w-sm rounded-2xl p-5"
      >
        <h2 className="font-display text-base font-bold">Élèves non marqués</h2>
        <p className="mt-2 text-sm text-muted">
          {count} élève{count > 1 ? "s" : ""} encore non marqué{count > 1 ? "s" : ""}. Voulez-vous
          les compter comme <span className="font-semibold text-danger">absents</span> lors de la
          soumission ?
        </p>
        <div className="mt-4 flex gap-2">
          <GlassButton variant="secondary" className="flex-1" onClick={onCancel}>
            Annuler
          </GlassButton>
          <GlassButton variant="primary" className="flex-1" onClick={onConfirm}>
            Oui, marquer absents
          </GlassButton>
        </div>
      </motion.div>
    </div>
  );
}