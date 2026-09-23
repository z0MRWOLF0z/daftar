"use client";

import { useMemo, useState } from "react";
import { Download, FileSearch, Play } from "lucide-react";
import { toast } from "sonner";
import { runReport } from "@/lib/actions/reports";
import type { getReportsAdminPage } from "@/lib/actions/admin-data";
import type { ReportRow, ReportSummary } from "@/lib/db/reporting";
import { todayISODate } from "@/lib/time";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { StatusBadge } from "@/components/glass/status-pill";
import { formatDateFR } from "@/lib/utils";
import { cn } from "@/lib/utils";

type ReportsData = Awaited<ReturnType<typeof getReportsAdminPage>>;

const EMPTY_SUMMARY: ReportSummary = { total: 0, present: 0, absent: 0, retard: 0, justifie: 0, rate: 0 };

export function ReportsAdmin({ data }: { data: ReportsData }) {
  const [filters, setFilters] = useState({
    from: "",
    to: todayISODate(),
    classId: "",
    subjectId: "",
    teacherId: "",
  });
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [summary, setSummary] = useState<ReportSummary>(EMPTY_SUMMARY);
  const [running, setRunning] = useState(false);

  const result = useMemo(() => (rows ?? []).length, [rows]);

  function set<K extends keyof typeof filters>(key: K, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  async function execute() {
    setRunning(true);
    try {
      const res = await runReport({
        classId: filters.classId || undefined,
        subjectId: filters.subjectId || undefined,
        teacherId: filters.teacherId || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
      setRows(res.rows);
      setSummary(res.summary);
      toast.success(`${res.rows.length} ligne${res.rows.length > 1 ? "s" : ""} extraite${res.rows.length > 1 ? "s" : ""}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rapport indisponible.");
      setRows([]);
      setSummary(EMPTY_SUMMARY);
    } finally {
      setRunning(false);
    }
  }

  function exportCSV() {
    if (!rows) return;
    const head = ["Date", "Élève", "Matricule", "Classe", "Matière", "Enseignant", "Séance", "Statut", "État séance"];
    const lines = rows.map((r) =>
      [
        r.date,
        r.studentName,
        r.matricule ?? "",
        r.className,
        r.subjectName,
        r.teacherName,
        r.slotLabel,
        r.status === "present" ? "Présent(e)" : r.status === "absent" ? "Absent(e)" : r.status === "retard" ? "En retard" : r.status === "absent_justifie" ? "Justifié(e)" : r.status,
        r.sessionStatus === "soumise" ? "Soumise" : r.sessionStatus === "modifiee_admin" ? "Modifiée admin" : "Brouillon",
      ].join(";"),
    );
    const csv = "\uFEFF" + [head.join(";"), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-hodhour-${filters.from ?? "debut"}-${filters.to ?? "fin"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-muted">Extraction et analyse</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Rapports</h1>
      </div>

      {/* Filtres */}
      <GlassCard className="p-5">
        <h2 className="font-display text-base font-semibold">Filtres</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Du" htmlFor="from">
            <GlassInput id="from" type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
          </Field>
          <Field label="Au" htmlFor="to">
            <GlassInput id="to" type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
          </Field>
          <Field label="Classe" htmlFor="classId">
            <GlassSelect id="classId" value={filters.classId} onChange={(e) => set("classId", e.target.value)}>
              <option value="">Toutes</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </GlassSelect>
          </Field>
          <Field label="Matière" htmlFor="subjectId">
            <GlassSelect id="subjectId" value={filters.subjectId} onChange={(e) => set("subjectId", e.target.value)}>
              <option value="">Toutes</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </GlassSelect>
          </Field>
          <Field label="Enseignant" htmlFor="teacherId">
            <GlassSelect id="teacherId" value={filters.teacherId} onChange={(e) => set("teacherId", e.target.value)}>
              <option value="">Tous</option>
              {data.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </GlassSelect>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <GlassButton onClick={execute} loading={running}>
            <Play className="h-4 w-4" /> Exécuter le rapport
          </GlassButton>
          {rows && rows.length > 0 && (
            <GlassButton variant="secondary" onClick={exportCSV}>
              <Download className="h-4 w-4" /> Exporter CSV
            </GlassButton>
          )}
        </div>
      </GlassCard>

      {/* Résumé */}
      {rows && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <SummaryCard label="Lignes" value={result} />
          <SummaryCard label="Présents" value={summary.present} accent="text-success" />
          <SummaryCard label="Absents" value={summary.absent} accent="text-danger" />
          <SummaryCard label="Retards" value={summary.retard} accent="text-warning" />
          <SummaryCard label="Justifiés" value={summary.justifie} accent="text-info" />
          <SummaryCard label="Taux de présence" value={`${summary.rate}%`} />
        </div>
      )}

      {/* Tableau */}
      {rows && rows.length > 0 && (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border/60 text-[11px] uppercase tracking-wider text-muted">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Élève</th>
                <th className="px-4 py-3">Classe</th>
                <th className="px-4 py-3">Matière</th>
                <th className="px-4 py-3">Enseignant</th>
                <th className="px-4 py-3">Séance</th>
                <th className="px-4 py-3">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.map((r, i) => (
                <tr key={`${r.sessionId}-${r.studentId}-${i}`} className="hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDateFR(r.date)}</td>
                  <td className="px-4 py-2.5 font-medium">
                    {r.studentName}
                    {r.matricule && <span className="block text-[11px] text-muted">{r.matricule}</span>}
                  </td>
                  <td className="px-4 py-2.5">{r.className}</td>
                  <td className="px-4 py-2.5">{r.subjectName}</td>
                  <td className="px-4 py-2.5">{r.teacherName}</td>
                  <td className="px-4 py-2.5">{r.slotLabel}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={r.status as "present" | "absent" | "retard" | "absent_justifie"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-3 text-[11px] text-muted">
            {rows.length >= 5000 ? "Limite de 5000 lignes atteinte — affinez les filtres. " : ""}
            <FileSearch className="inline h-3.5 w-3.5" /> Période : {filters.from || "début"} → {filters.to || "aujourd'hui"}.
          </p>
        </GlassCard>
      )}

      {rows && rows.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune donnée pour ces filtres.
        </GlassCard>
      )}
    </div>
  );
}

function SummaryCard({ label, value, accent }: { label: string; value: number | string; accent?: string }) {
  return (
    <GlassCard className="p-4">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={cn("mt-1 font-display text-xl font-bold", accent)}>{value}</p>
    </GlassCard>
  );
}