"use client";

import { useMemo, useState } from "react";
import { DoorOpen, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addTimetableEntry,
  removeTimetableEntry,
  toggleTimetableActive,
} from "@/lib/actions/admin";
import type { getTimetableAdminPage } from "@/lib/actions/admin-data";
import { todayISODate } from "@/lib/time";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";
import { WEEKDAYS_FR } from "@/lib/time";

type TimetableData = Awaited<ReturnType<typeof getTimetableAdminPage>>;

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: WEEKDAYS_FR[d] }));

export function TimetableAdmin({ data }: { data: TimetableData }) {
  const [entries, setEntries] = useState(data.entries);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const byDay = useMemo(() => {
    const map = new Map<number, typeof entries>();
    for (const e of entries) {
      const list = map.get(e.dayOfWeek) ?? [];
      list.push(e);
      map.set(e.dayOfWeek, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.slotStart.localeCompare(b.slotStart));
    }
    return map;
  }, [entries]);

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
      toast.success("Séance ajoutée à l'emploi du temps.");
      setAdding(false);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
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

  async function removeEntry(id: string, label: string) {
    if (!confirm(`Supprimer cette séance (${label}) de l'emploi du temps ?`)) return;
    try {
      await removeTimetableEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
      toast.success("Séance supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  if (!data.yearId) {
    return (
      <GlassCard className="p-6 text-center text-sm text-muted">
        L'année scolaire n'est pas configurée. Rendez-vous dans Paramètres pour commencer.
      </GlassCard>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Grille hebdomadaire</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Emploi du temps</h1>
        </div>
        <GlassButton size="sm" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Ajouter une séance
        </GlassButton>
      </div>

      {entries.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune séance programmée. Ajoutez la première pour que les enseignants puissent remplir
          l'appel.
        </GlassCard>
      )}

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
                <GlassCard key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-24 shrink-0 text-xs font-semibold text-muted">
                      {e.slotStart}–{e.slotEnd}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {e.className} · {e.subjectName}
                        {e.groupLabel ? ` (Groupe ${e.groupLabel})` : ""}
                      </p>
                      <p className="flex items-center gap-1 truncate text-xs text-muted">
                        {e.teacherName}
                        {e.room && (
                          <span className="inline-flex items-center gap-1">
                            · <DoorOpen className="h-3 w-3" /> Salle {e.room}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                        (e.isActive
                          ? "bg-success-soft text-success"
                          : "bg-surface text-muted")
                      }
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
                      onClick={() => removeEntry(e.id, `${e.subjectName} ${e.slotStart}`)}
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

      <Modal open={adding} onClose={() => setAdding(false)} title="Nouvelle séance">
        <form action={submit} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Jour" htmlFor="day">
              <GlassSelect id="day" name="day" defaultValue={1}>
                {DAY_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Créneau" htmlFor="slot">
              <GlassSelect id="slot" name="slot" required>
                <option value="">— Créneau —</option>
                {data.slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s.start_time}–{s.end_time})
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Classe" htmlFor="class">
              <GlassSelect id="class" name="class" required>
                <option value="">— Classe —</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Matière" htmlFor="subject">
              <GlassSelect id="subject" name="subject" required>
                <option value="">— Matière —</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Enseignant" htmlFor="teacher">
              <GlassSelect id="teacher" name="teacher" required>
                <option value="">— Enseignant —</option>
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Salle (optionnel)" htmlFor="room">
              <GlassInput id="room" name="room" />
            </Field>
            <Field label="Groupe (optionnel)" htmlFor="group">
              <GlassInput id="group" name="group" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Valide à partir du" htmlFor="validFrom">
              <GlassInput id="validFrom" name="validFrom" type="date" defaultValue={todayISODate()} />
            </Field>
            <Field label="Jusqu'au (optionnel)" htmlFor="validUntil">
              <GlassInput id="validUntil" name="validUntil" type="date" />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton variant="secondary" type="button" onClick={() => setAdding(false)}>
              Annuler
            </GlassButton>
            <GlassButton type="submit" loading={busy}>
              Ajouter
            </GlassButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}