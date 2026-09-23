"use client";

import { useMemo, useState } from "react";
import { ClipboardPaste, Copy, DoorOpen, List, Plus, Power, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addTimetableEntry,
  bulkAddTimetableEntries,
  duplicateTimetableDay,
  removeTimetableEntry,
  toggleTimetableActive,
} from "@/lib/actions/admin";
import type { getTimetableAdminPage } from "@/lib/actions/admin-data";
import { todayISODate, WEEKDAYS_FR } from "@/lib/time";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";
import { cn } from "@/lib/utils";

type TimetableData = Awaited<ReturnType<typeof getTimetableAdminPage>>;
type Entry = TimetableData["entries"][number];
type Slot = TimetableData["slots"][number];

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: WEEKDAYS_FR[d] }));
const DAY_SHORT: Record<number, string> = { 1: "Lun", 2: "Mar", 3: "Mer", 4: "Jeu", 5: "Ven", 6: "Sam" };
const DAY_TOKENS: Record<string, number> = {
  l: 1, lu: 1, lun: 1, lundi: 1,
  ma: 2, mar: 2, mardi: 2,
  me: 3, mer: 3, mercredi: 3,
  j: 4, je: 4, jeu: 4, jeudi: 4,
  v: 5, ve: 5, ven: 5, vendredi: 5,
  sa: 6, sam: 6, samedi: 6,
};

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function matchScore(q: string, cand: string): number {
  const nq = norm(q);
  const nc = norm(cand);
  if (!nq || !nc) return 0;
  if (nq === nc) return 100;
  if (nc.includes(nq)) return 70;
  if (nq.includes(nc)) return 55;
  const tq = nq.split(" ");
  const tc = nc.split(" ");
  let hit = 0;
  for (const a of tq) if (tc.includes(a)) hit++;
  return (hit / Math.max(tq.length, tc.length)) * 40;
}

function bestMatch(
  q: string,
  items: { id: string; label: string }[],
  min = 45,
): { id: string; label: string } | null {
  let best: { id: string; label: string; score: number } | null = null;
  for (const it of items) {
    const score = Math.max(matchScore(q, it.label), matchScore(q, it.label.split(" ").reverse().join(" ")));
    if (score >= min && (!best || score > best.score)) best = { ...it, score };
  }
  return best ? { id: best.id, label: best.label } : null;
}

function dayFrom(token: string): number | null {
  const t = norm(token);
  if (/^\d{1,2}$/.test(t)) {
    const n = Number(t);
    return n >= 1 && n <= 7 ? n : null;
  }
  if (/^\d$/.test(t)) return Number(t);
  if (t === "m" || t === "s" || t === "d" || t === "di" || t === "dimanche" || t === "dim") return null;
  return DAY_TOKENS[t] ?? null;
}

function slotFrom(token: string, slots: Slot[]): Slot | null {
  const t = norm(token);
  const exact = slots.find((s) => norm(s.label) === t || s.start_time === token.trim());
  if (exact) return exact;
  const starts: Slot[] = [];
  const labels: Slot[] = [];
  for (const s of slots) {
    if (s.start_time.startsWith(token.trim())) starts.push(s);
    if (norm(s.label).startsWith(t)) labels.push(s);
  }
  return starts[0] ?? labels[0] ?? null;
}

interface ParsedRow {
  key: string;
  day: number | null;
  slot: { id: string; label: string } | null;
  class: { id: string; label: string } | null;
  subject: { id: string; label: string } | null;
  teacher: { id: string; label: string } | null;
  room: string | null;
  group: string | null;
}

function parsePaste(raw: string, slots: Slot[], classes: { id: string; name: string }[], subjects: { id: string; name: string }[], teachers: { id: string; full_name: string }[], dayFallback: number): ParsedRow[] {
  const classList = classes.map((c) => ({ id: c.id, label: c.name }));
  const subjectList = subjects.map((s) => ({ id: s.id, label: s.name }));
  const teacherList = teachers.map((t) => ({ id: t.id, label: t.full_name }));
  const rows: ParsedRow[] = [];
  let n = 0;
  for (const line of raw.split(/\r?\n/)) {
    const cols = line.split(/[\t,;|]+/).map((s) => s.trim()).filter(Boolean);
    if (cols.length === 0) continue;
    n++;
    if (cols.length < 5) {
      rows.push({ key: `r${n}`, day: null, slot: null, class: null, subject: null, teacher: null, room: null, group: null });
      continue;
    }
    const [dayToken, slotToken, classToken, subjectToken, teacherToken, roomToken, groupToken] = cols;
    rows.push({
      key: `r${n}`,
      day: dayFrom(dayToken) ?? dayFallback,
      slot: slotFrom(slotToken, slots),
      class: bestMatch(classToken, classList),
      subject: bestMatch(subjectToken, subjectList),
      teacher: bestMatch(teacherToken, teacherList),
      room: roomToken || null,
      group: groupToken || null,
    });
  }
  return rows;
}

function cellKey(day: number, slotId: string) {
  return `${day}:${slotId}`;
}

export function TimetableAdmin({ data }: { data: TimetableData }) {
  const [entries, setEntries] = useState(data.entries);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [teacherFilter, setTeacherFilter] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [cellOpen, setCellOpen] = useState<{ day: number; slotId: string; entry?: Entry } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);

  const sortedSlots = useMemo(
    () => [...data.slots].sort((a, b) => a.order_index - b.order_index),
    [data.slots],
  );
  const slotById = useMemo(() => new Map(sortedSlots.map((s) => [s.id, s])), [sortedSlots]);

  const byCell = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of entries) {
      const k = cellKey(e.dayOfWeek, e.slotId);
      const list = map.get(k) ?? [];
      list.push(e);
      map.set(k, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.className.localeCompare(b.className));
    return map;
  }, [entries]);

  const byDay = useMemo(() => {
    const map = new Map<number, Entry[]>();
    for (const e of entries) {
      const list = map.get(e.dayOfWeek) ?? [];
      list.push(e);
      map.set(e.dayOfWeek, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.slotStart.localeCompare(b.slotStart));
    return map;
  }, [entries]);

  const conflictIds = useMemo(() => {
    const set = new Set<string>();
    for (const day of [1, 2, 3, 4, 5, 6]) {
      for (const slot of sortedSlots) {
        if (slot.is_break) continue;
        const cell = byCell.get(cellKey(day, slot.id));
        if (!cell || cell.length < 2) continue;
        const mark = (k: (e: Entry) => string | null) => {
          const groups = new Map<string, Entry[]>();
          for (const e of cell) {
            const key = k(e);
            if (!key) continue;
            const list = groups.get(key) ?? [];
            list.push(e);
            groups.set(key, list);
          }
          for (const list of groups.values()) if (list.length > 1) for (const e of list) set.add(e.id);
        };
        mark((e) => e.classId);
        mark((e) => e.teacherId);
        mark((e) => e.room);
      }
    }
    return set;
  }, [byCell, sortedSlots]);

  async function submit(formData: FormData) {
    setBusy(true);
    const raw = {
      dayOfWeek: Number(formData.get("day")),
      periodSlotId: String(formData.get("slot")),
      classId: String(formData.get("class")),
      subjectId: String(formData.get("subject")),
      teacherId: String(formData.get("teacher")),
      room: formData.get("room") ? String(formData.get("room")) : null,
      groupLabel: formData.get("group") ? String(formData.get("group")) : null,
      validFrom: formData.get("validFrom") ? String(formData.get("validFrom")) : todayISODate(),
      validUntil: formData.get("validUntil") ? String(formData.get("validUntil")) : null,
    };
    try {
      if (!raw.periodSlotId || !raw.classId || !raw.subjectId || !raw.teacherId) {
        throw new Error("Renseignez le créneau, la classe, la matière et l'enseignant.");
      }
      await addTimetableEntry(raw);
      if (cellOpen?.entry) {
        await removeTimetableEntry(cellOpen.entry.id);
        toast.success("Séance modifiée.");
      } else {
        toast.success("Séance ajoutée à l'emploi du temps.");
      }
      setCellOpen(null);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeFromCell(entry: Entry) {
    if (!confirm(`Supprimer cette séance (${entry.subjectName} · ${entry.className}) ?`)) return;
    try {
      await removeTimetableEntry(entry.id);
      setCellOpen(null);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function toggleActive(id: string, active: boolean) {
    try {
      await toggleTimetableActive(id, active);
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, isActive: active } : e)));
      toast.success(active ? "Séance activée." : "Séance désactivée (l'appel n'y est plus demandé).");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  // ---- paste ----
  const [pasteRaw, setPasteRaw] = useState("");
  const [pasteRows, setPasteRows] = useState<ParsedRow[]>([]);
  const [pasteFallbackDay, setPasteFallbackDay] = useState<number>(1);

  function analyse() {
    if (!pasteRaw.trim()) {
      toast.error("Collez d'abord le contenu (au moins 5 colonnes par ligne).");
      return;
    }
    const rows = parsePaste(
      pasteRaw,
      sortedSlots,
      data.classes,
      data.subjects,
      data.teachers,
      pasteFallbackDay,
    );
    setPasteRows(rows);
    if (rows.length === 0) toast.error("Aucune ligne lisible.");
  }

  function patchRow(key: string, patch: Partial<ParsedRow>) {
    setPasteRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function rowMissing(r: ParsedRow): string | null {
    if (!r.day) return "jour";
    if (!r.slot) return "créneau";
    if (!r.class) return "classe";
    if (!r.subject) return "matière";
    if (!r.teacher) return "enseignant";
    return null;
  }

  async function commitPaste() {
    const okRows = pasteRows.map((r) => ({ r, missing: rowMissing(r) }));
    const bad = okRows.filter((x) => x.missing);
    if (bad.length > 0) {
      toast.error(`${bad.length} ligne(s) mal renseignée(s) (${bad[0].missing}).`);
      return;
    }
    setBusy(true);
    try {
      await bulkAddTimetableEntries(
        okRows.map(({ r }) => ({
          dayOfWeek: r.day as number,
          periodSlotId: r.slot!.id,
          classId: r.class!.id,
          subjectId: r.subject!.id,
          teacherId: r.teacher!.id,
          room: r.room,
          groupLabel: r.group,
          validFrom: todayISODate(),
          validUntil: null,
        })),
      );
      toast.success(`${okRows.length} séance(s) ajoutée(s).`);
      setPasteOpen(false);
      setPasteRaw("");
      setPasteRows([]);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }

  // ---- copy day ----
  const [copyFrom, setCopyFrom] = useState<number>(1);
  const [copyTo, setCopyTo] = useState<number[]>([2]);

  async function doCopy() {
    if (copyTo.length === 0) {
      toast.error("Choisissez au moins un jour cible.");
      return;
    }
    setBusy(true);
    try {
      await duplicateTimetableDay(copyFrom, copyTo);
      toast.success(`Emploi du temps du ${WEEKDAYS_FR[copyFrom]} dupliqué.`);
      setCopyOpen(false);
      setCopyTo([]);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Duplication impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (!data.yearId) {
    return (
      <GlassCard className="p-6 text-center text-sm text-muted">
        L'année scolaire n'est pas configurée. Rendez-vous dans Paramètres pour commencer.
      </GlassCard>
    );
  }

  const renderChips = (cell: Entry[], showTeacher: boolean) =>
    cell
      .filter((e) => !teacherFilter || e.teacherId === teacherFilter)
      .map((e) => {
        const conflict = conflictIds.has(e.id);
        return (
          <button
            key={e.id}
            type="button"
            onClick={() => setCellOpen({ day: e.dayOfWeek, slotId: e.slotId, entry: e })}
            title={
              conflict
                ? "Conflit : une autre séance partage la même classe, le même enseignant ou la même salle."
                : "Modifier la séance"
            }
            className={cn(
              "group flex w-full flex-col rounded-md border px-1.5 py-1 text-left text-[11px] transition-colors",
              e.isActive
                ? "border-border bg-surface hover:bg-surface-strong"
                : "border-dashed border-border text-muted opacity-70",
              conflict && "border-warning/60 bg-warning-soft",
            )}
          >
            <span className="truncate font-semibold">
              {e.subjectName}
              <span className="text-muted"> · {e.className}</span>
              {e.groupLabel && <span className="text-muted"> (G.{e.groupLabel})</span>}
            </span>
            <span className="flex items-center gap-1 truncate text-muted">
              {showTeacher ? e.teacherName : null}
              {e.room && (
                <span className="inline-flex items-center gap-0.5">
                  <DoorOpen className="h-2.5 w-2.5" /> Salle {e.room}
                </span>
              )}
            </span>
          </button>
        );
      });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Grille hebdomadaire</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Emploi du temps</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5">
            <GlassButton size="sm" variant={view === "grid" ? "primary" : "ghost"} onClick={() => setView("grid")}>
              <Table2 className="h-4 w-4" /> Grille
            </GlassButton>
            <GlassButton size="sm" variant={view === "list" ? "primary" : "ghost"} onClick={() => setView("list")}>
              <List className="h-4 w-4" /> Liste
            </GlassButton>
          </div>
          <GlassButton size="sm" variant="secondary" onClick={() => setPasteOpen(true)}>
            <ClipboardPaste className="h-4 w-4" /> Coller (Excel)
          </GlassButton>
          <GlassButton size="sm" variant="secondary" onClick={() => setCopyOpen(true)}>
            <Copy className="h-4 w-4" /> Dupliquer un jour
          </GlassButton>
          <GlassButton size="sm" onClick={() => setCellOpen({ day: 1, slotId: (sortedSlots.find((s) => !s.is_break) ?? sortedSlots[0])?.id ?? "" })}>
            <Plus className="h-4 w-4" /> Ajouter une séance
          </GlassButton>
        </div>
      </div>

      {view === "grid" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Mode enseignant :</span>
          <GlassSelect
            className="w-64"
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            aria-label="Filtrer par enseignant"
          >
            <option value="">Toutes les séances</option>
            {data.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </GlassSelect>
          {teacherFilter && (
            <span className="text-xs text-muted">
              Seule la semaine de cet enseignant est affichée · « + » = ajouter une séance pour lui.
            </span>
          )}
        </div>
      )}

      {entries.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune séance programmée. Ajoutez la première pour que les enseignants puissent remplir l'appel.
          Vous pouvez aussi coller un tableau Excel : <span className="font-medium text-foreground">Jour, Créneau, Classe, Matière, Enseignant, (Salle)</span>.
        </GlassCard>
      )}

      {/* ---------------- vue grille ---------------- */}
      {view === "grid" && (
        <GlassCard className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="sticky left-0 z-10 w-28 border-r border-border bg-surface px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Créneaux
                  </th>
                  {DAY_OPTIONS.map(({ value, label }) => (
                    <th key={value} className="px-2 py-2">
                      <span className="text-xs font-semibold text-foreground">{DAY_SHORT[value]}</span>
                      {!data.activeDays[value] && (
                        <span className="ml-1 rounded-full bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                          Inactif
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedSlots.map((slot) => {
                  if (slot.is_break) {
                    return (
                      <tr key={slot.id} className="bg-surface/60">
                        <td
                          colSpan={7}
                          className="px-3 py-1.5 text-[11px] italic text-muted"
                        >
                          Pause — {slot.label} ({slot.start_time}–{slot.end_time})
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={slot.id} className="border-b border-border/60 last:border-0">
                      <td className="sticky left-0 z-10 border-r border-border bg-surface px-2 py-1 align-top">
                        <p className="text-xs font-medium">{slot.label}</p>
                        <p className="text-[10px] text-muted">
                          {slot.start_time}–{slot.end_time}
                        </p>
                      </td>
                      {DAY_OPTIONS.map(({ value: day, label }) => {
                        const cell = byCell.get(cellKey(day, slot.id)) ?? [];
                        const visible = cell.filter((e) => !teacherFilter || e.teacherId === teacherFilter);
                        if (!data.activeDays[day] && visible.length === 0) {
                          return <td key={day} className="border-x border-border/40 bg-background/40 p-1 align-top" />;
                        }
                        return (
                          <td key={day} className="border-x border-border/40 p-1 align-top">
                            <div className="flex min-h-[52px] flex-col gap-1">
                              {renderChips(cell, !teacherFilter)}
                              <button
                                type="button"
                                onClick={() => setCellOpen({ day, slotId: slot.id })}
                                className="flex h-5 w-full items-center justify-center rounded border border-dashed border-transparent text-muted opacity-0 transition-opacity hover:border-border hover:opacity-100 group-hover:opacity-40"
                                aria-label={`Ajouter au ${label} ${slot.label}`}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {conflictIds.size > 0 && (
            <div className="border-t border-border px-4 py-2 text-[11px] text-warning">
              Quelques séances partagent la même classe, le même enseignant ou la même salle sur un même
              créneau — elles sont surlignées en jaune. Vérifiez avant de continuer.
            </div>
          )}
        </GlassCard>
      )}

      {/* ---------------- vue liste ---------------- */}
      {view === "list" && (
        <>
          {DAY_OPTIONS.map(({ value, label }) => {
            const dayEntries = byDay.get(value);
            if (!dayEntries) return null;
            const isActiveDay = data.activeDays[value];
            return (
              <div key={value}>
                <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  {label}
                  {!isActiveDay && (
                    <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                      Jour inactif
                    </span>
                  )}
                </p>
                <div className="flex flex-col gap-2">
                  {dayEntries.map((e) => (
                    <GlassCard
                      key={e.id}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3",
                        conflictIds.has(e.id) && "ring-1 ring-warning/60",
                      )}
                    >
                      <button
                        type="button"
                        className="flex min-w-0 items-center gap-3 text-left"
                        onClick={() => setCellOpen({ day: value, slotId: e.slotId, entry: e })}
                      >
                        <span className="w-24 shrink-0 text-xs font-semibold text-muted">
                          {e.slotStart}–{e.slotEnd}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">
                            {e.className} · {e.subjectName}
                            {e.groupLabel ? ` (Groupe ${e.groupLabel})` : ""}
                          </span>
                          <span className="flex items-center gap-1 truncate text-xs text-muted">
                            {e.teacherName}
                            {e.room && (
                              <span className="inline-flex items-center gap-1">
                                · <DoorOpen className="h-3 w-3" /> Salle {e.room}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            e.isActive ? "bg-success-soft text-success" : "bg-surface text-muted",
                          )}
                        >
                          {e.isActive ? "Actif" : "Désactivée"}
                        </span>
                        <GlassButton
                          variant="ghost"
                          size="iconSm"
                          className="text-muted"
                          aria-label={`${e.isActive ? "Désactiver" : "Activer"} la séance`}
                          onClick={() => toggleActive(e.id, !e.isActive)}
                        >
                          <Power className="h-4 w-4" />
                        </GlassButton>
                        <GlassButton
                          variant="ghost"
                          size="iconSm"
                          className="text-muted hover:text-danger"
                          aria-label="Supprimer la séance"
                          onClick={() => removeFromCell(e)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </GlassButton>
                      </div>
                    </GlassCard>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* ---------- édition d'une cellule ---------- */}
      <Modal
        open={cellOpen !== null}
        onClose={() => setCellOpen(null)}
        title={cellOpen?.entry ? "Modifier la séance" : "Nouvelle séance"}
      >
        {cellOpen && (
          <form action={submit} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Jour" htmlFor="day">
                <GlassSelect id="day" name="day" defaultValue={cellOpen.day}>
                  {DAY_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </GlassSelect>
              </Field>
              <Field label="Créneau" htmlFor="slot">
                <GlassSelect id="slot" name="slot" defaultValue={cellOpen.slotId || undefined} required>
                  <option value="">— Créneau —</option>
                  {data.slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.start_time}–{s.end_time})
                    </option>
                  ))}
                </GlassSelect>
              </Field>
              <Field label="Classe" htmlFor="class">
                <GlassSelect
                  id="class"
                  name="class"
                  defaultValue={cellOpen.entry?.classId}
                  required
                >
                  <option value="">— Classe —</option>
                  {data.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </GlassSelect>
              </Field>
              <Field label="Matière" htmlFor="subject">
                <GlassSelect
                  id="subject"
                  name="subject"
                  defaultValue={cellOpen.entry?.subjectId}
                  required
                >
                  <option value="">— Matière —</option>
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </GlassSelect>
              </Field>
              <Field label="Enseignant" htmlFor="teacher">
                <GlassSelect
                  id="teacher"
                  name="teacher"
                  defaultValue={cellOpen.entry?.teacherId ?? teacherFilter}
                  required
                >
                  <option value="">— Enseignant —</option>
                  {data.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </GlassSelect>
              </Field>
              <Field label="Salle (optionnel)" htmlFor="room">
                <GlassInput id="room" name="room" defaultValue={cellOpen.entry?.room ?? undefined} />
              </Field>
              <Field label="Groupe (optionnel)" htmlFor="group">
                <GlassInput id="group" name="group" defaultValue={cellOpen.entry?.groupLabel ?? undefined} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Valide à partir du" htmlFor="validFrom">
                <GlassInput id="validFrom" name="validFrom" type="date" defaultValue={cellOpen.entry?.validFrom ?? todayISODate()} />
              </Field>
              <Field label="Jusqu'au (optionnel)" htmlFor="validUntil">
                <GlassInput id="validUntil" name="validUntil" type="date" defaultValue={cellOpen.entry?.validUntil ?? undefined} />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              {cellOpen.entry && (
                <GlassButton variant="danger" type="button" onClick={() => removeFromCell(cellOpen.entry!)}>
                  Supprimer
                </GlassButton>
              )}
              <GlassButton variant="secondary" type="button" onClick={() => setCellOpen(null)}>
                Annuler
              </GlassButton>
              <GlassButton type="submit" loading={busy}>
                {cellOpen.entry ? "Enregistrer" : "Ajouter"}
              </GlassButton>
            </div>
          </form>
        )}
      </Modal>

      {/* ---------- collage Excel ---------- */}
      <Modal open={pasteOpen} onClose={() => setPasteOpen(false)} title="Coller un tableau Excel">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Copiez vos lignes depuis Excel et collez-les ici. Chaque ligne :{" "}
            <span className="font-medium text-foreground">
              Jour, Créneau, Classe, Matière, Enseignant, (Salle), (Groupe)
            </span>.
            <br />
            Jour = 1 à 6 ou Lun/Mar/Mer… · Créneau = nom ou heure de début. Noms reconnus automatiquement,
            onglets de sélection pour corriger.
          </p>
          <GlassTextarea
            value={pasteRaw}
            onChange={(e) => setPasteRaw(e.target.value)}
            rows={8}
            placeholder={"1\t08:00\t1ST2\tPhysique\tM. Ben Ali\tLabo 2\n3\t2\t1SC2\tMath\tMme Trabelsi"}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              Jour par défaut
              <GlassSelect
                className="w-32"
                value={pasteFallbackDay}
                onChange={(e) => setPasteFallbackDay(Number(e.target.value))}
              >
                {DAY_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </GlassSelect>
            </label>
            <GlassButton variant="secondary" onClick={analyse}>
              Analyser
            </GlassButton>
          </div>

          {pasteRows.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-muted">{pasteRows.length} ligne(s) analysée(s)</p>
              {pasteRows.map((r) => {
                const missing = rowMissing(r);
                return (
                  <div
                    key={r.key}
                    className={cn(
                      "flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                      missing ? "border-warning/50 bg-warning-soft" : "border-border bg-surface",
                    )}
                  >
                    <span className="w-16 font-medium">
                      {r.day ? WEEKDAYS_FR[r.day] : "—"}
                    </span>
                    {missing === "créneau" ? (
                      <GlassSelect className="w-40" value="" onChange={(e) => {
                        const sl = data.slots.find((s) => s.id === e.target.value);
                        patchRow(r.key, { slot: sl ? { id: sl.id, label: sl.label } : null });
                      }}>
                        <option value="">Créneau ?</option>
                        {data.slots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </GlassSelect>
                    ) : (
                      <span className="w-24 truncate">{r.slot?.label ?? "—"}</span>
                    )}
                    {missing === "classe" || (missing !== "créneau" && !r.class) ? (
                      <GlassSelect className="w-36" value="" onChange={(e) => patchRow(r.key, { class: { id: e.target.value, label: data.classes.find((c) => c.id === e.target.value)?.name ?? "" } })}>
                        <option value="">Classe ?</option>
                        {data.classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </GlassSelect>
                    ) : (
                      <span className="w-24 truncate">{r.class?.label ?? "—"}</span>
                    )}
                    {missing === "matière" ? (
                      <GlassSelect className="w-36" value="" onChange={(e) => patchRow(r.key, { subject: { id: e.target.value, label: data.subjects.find((s) => s.id === e.target.value)?.name ?? "" } })}>
                        <option value="">Matière ?</option>
                        {data.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </GlassSelect>
                    ) : (
                      <span className="w-32 truncate">{r.subject?.label ?? "—"}</span>
                    )}
                    {missing === "enseignant" ? (
                      <GlassSelect className="w-44" value="" onChange={(e) => patchRow(r.key, { teacher: { id: e.target.value, label: data.teachers.find((t) => t.id === e.target.value)?.full_name ?? "" } })}>
                        <option value="">Enseignant ?</option>
                        {data.teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name}
                          </option>
                        ))}
                      </GlassSelect>
                    ) : (
                      <span className="w-40 truncate">{r.teacher?.label ?? "—"}</span>
                    )}
                    {r.room && <span className="text-muted">Salle {r.room}</span>}
                    {r.group && <span className="text-muted">G.{r.group}</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <GlassButton variant="secondary" type="button" onClick={() => setPasteOpen(false)}>
              Annuler
            </GlassButton>
            <GlassButton onClick={commitPaste} loading={busy} disabled={pasteRows.length === 0}>
              Ajouter les séances
            </GlassButton>
          </div>
        </div>
      </Modal>

      {/* ---------- dupliquer un jour ---------- */}
      <Modal open={copyOpen} onClose={() => setCopyOpen(false)} title="Dupliquer un jour">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Recopiez toutes les séances d'un jour vers un ou plusieurs autres jours de la semaine.
          </p>
          <Field label="Copier depuis" htmlFor="copyFrom">
            <GlassSelect id="copyFrom" value={copyFrom} onChange={(e) => setCopyFrom(Number(e.target.value))}>
              {DAY_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </GlassSelect>
          </Field>
          <Field label="Vers les jours suivants">
            <div className="flex flex-wrap gap-2">
              {DAY_OPTIONS.filter((d) => d.value !== copyFrom).map((d) => (
                <label
                  key={d.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium",
                    copyTo.includes(d.value) ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface text-muted",
                  )}
                >
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={copyTo.includes(d.value)}
                    onChange={() =>
                      setCopyTo((prev) =>
                        prev.includes(d.value) ? prev.filter((x) => x !== d.value) : [...prev, d.value],
                      )
                    }
                  />
                  {d.label}
                </label>
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <GlassButton variant="secondary" type="button" onClick={() => setCopyOpen(false)}>
              Annuler
            </GlassButton>
            <GlassButton onClick={doCopy} loading={busy}>
              Dupliquer
            </GlassButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}