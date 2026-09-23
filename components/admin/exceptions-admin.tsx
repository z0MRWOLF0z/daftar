"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarOff, Plus, Trash2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { addException, removeException } from "@/lib/actions/admin";
import type { getExceptionsAdminPage } from "@/lib/actions/admin-data";
import { todayISODate } from "@/lib/time";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";
import { formatDateFR } from "@/lib/utils";
import { type LucideIcon } from "lucide-react";

type ExceptionsData = Awaited<ReturnType<typeof getExceptionsAdminPage>>;

const TYPE_OPTIONS: { value: string; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "annulee", label: "Annuler une séance", hint: "Aucun appel ne sera demandé.", icon: CalendarOff },
  { value: "remplacement", label: "Remplacement (un autre enseignant)", hint: "La séance apparaît au nouvel enseignant.", icon: UserCog },
  { value: "salle_changee", label: "Changement de salle", hint: "La salle affichée est mise à jour.", icon: CalendarOff },
  { value: "ajout_exceptionnel", label: "Séance exceptionnelle", hint: "Séance ajoutée sans entrée d'emploi du temps.", icon: AlertTriangle },
];

export function ExceptionsAdmin({ data }: { data: ExceptionsData }) {
  const [exceptions, setExceptions] = useState(data.exceptions);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState("annulee");
  const [classId, setClassId] = useState("");
  const [slotId, setSlotId] = useState("");

  const matchingEntries = useMemo(() => {
    if (!classId || !slotId) return [];
    return data.entries.filter((e) => e.classId === classId && e.slotId === slotId);
  }, [classId, slotId, data.entries]);

  const needsEntry = type === "annulee" || type === "remplacement" || type === "salle_changee";

  async function submit(formData: FormData) {
    setBusy(true);
    const raw = {
      date: formData.get("date") ? String(formData.get("date")) : todayISODate(),
      timetableEntryId: formData.get("entry") ? String(formData.get("entry")) : null,
      classId: formData.get("class") ? String(formData.get("class")) : "",
      periodSlotId: formData.get("slot") ? String(formData.get("slot")) : "",
      subjectId: formData.get("subject") ? String(formData.get("subject")) : null,
      type,
      replacementTeacherId: formData.get("replacementTeacher") ? String(formData.get("replacementTeacher")) : null,
      newRoom: formData.get("newRoom") ? String(formData.get("newRoom")) : null,
      reason: formData.get("reason") ? String(formData.get("reason")) : null,
    };
    try {
      if (!raw.classId || !raw.periodSlotId) throw new Error("Renseignez la classe et le créneau.");
      if (type === "remplacement" && !raw.replacementTeacherId) {
        throw new Error("Sélectionnez l'enseignant chargé du remplacement.");
      }
      if (type === "ajout_exceptionnel" && !raw.subjectId) {
        throw new Error("Sélectionnez la matière.");
      }
      await addException(raw);
      toast.success("Exception enregistrée.");
      setAdding(false);
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer cette exception ?")) return;
    try {
      await removeException(id);
      setExceptions((prev) => prev.filter((e) => e.id !== id));
      toast.success("Exception supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  const typeMeta = TYPE_OPTIONS.find((t) => t.value === type)!;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Entorses ponctuelles à l'emploi du temps</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Exceptions</h1>
        </div>
        <GlassButton size="sm" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Nouvelle exception
        </GlassButton>
      </div>

      {exceptions.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune exception. Tous les créneaux suivent l'emploi du temps.
        </GlassCard>
      )}

      <div className="flex flex-col gap-2">
        {exceptions.map((e) => {
          const meta = TYPE_OPTIONS.find((t) => t.value === e.type);
          const IconCmp = meta?.icon ?? AlertTriangle;
          return (
            <GlassCard key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
                  <IconCmp className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {formatDateFR(e.date)} · {e.className} · {e.subjectName !== "—" ? e.subjectName : "Toute la classe"}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {meta?.label ?? e.type} · Séance {e.periodSlotLabel} · {e.teacherName !== "—" ? e.teacherName : ""}
                    {e.replacementTeacherName ? ` → ${e.replacementTeacherName}` : ""}
                    {e.newRoom ? ` · Salle ${e.newRoom}` : ""}
                    {e.reason ? ` · ${e.reason}` : ""}
                  </p>
                </div>
              </div>
              <GlassButton
                variant="ghost"
                size="iconSm"
                className="text-muted hover:text-danger"
                aria-label="Supprimer l'exception"
                onClick={() => remove(e.id)}
              >
                <Trash2 className="h-4 w-4" />
              </GlassButton>
            </GlassCard>
          );
        })}
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Nouvelle exception">
        <form action={submit} className="flex flex-col gap-4">
          <Field label="Type d'exception">
            <GlassSelect value={type} onChange={(e) => setType(e.target.value)}>
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </GlassSelect>
            <p className="mt-1 text-xs text-muted">{typeMeta.hint}</p>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date" htmlFor="date">
              <GlassInput id="date" name="date" type="date" defaultValue={todayISODate()} />
            </Field>
            <Field label="Créneau" htmlFor="slot">
              <GlassSelect
                id="slot"
                name="slot"
                required
                value={slotId}
                onChange={(e) => setSlotId(e.target.value)}
              >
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
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">— Classe —</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            {type === "ajout_exceptionnel" ? (
              <>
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
                <Field label="Enseignant chargé" htmlFor="replacementTeacher">
                  <GlassSelect id="replacementTeacher" name="replacementTeacher" required>
                    <option value="">— Enseignant —</option>
                    {data.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </GlassSelect>
                </Field>
              </>
            ) : (
              <>
                {matchingEntries.length > 0 && (
                  <Field
                    label="Concerne"
                    hint="Laissez « Toute la classe » pour annuler/modifier toutes les séances de ce créneau."
                    htmlFor="entry"
                  >
                    <GlassSelect id="entry" name="entry" defaultValue="">
                      <option value="">Toute la classe (chaque séance du créneau)</option>
                      {matchingEntries.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.subjectName} · {e.teacherName}
                        </option>
                      ))}
                    </GlassSelect>
                  </Field>
                )}
                {type === "remplacement" && (
                  <Field label="Enseignant de remplacement" htmlFor="replacementTeacher">
                    <GlassSelect id="replacementTeacher" name="replacementTeacher" required>
                      <option value="">— Enseignant —</option>
                      {data.teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </GlassSelect>
                  </Field>
                )}
                {type === "salle_changee" && (
                  <Field label="Nouvelle salle" htmlFor="newRoom">
                    <GlassInput id="newRoom" name="newRoom" required />
                  </Field>
                )}
                {type === "annulee" && (
                  <Field label="Motif (optionnel)" htmlFor="reason">
                    <GlassInput id="reason" name="reason" />
                  </Field>
                )}
              </>
            )}
          </div>

          <Field label="Motif / détail (optionnel)" htmlFor="reason">
            <GlassInput id="reason" name="reason" />
          </Field>

          <div className="flex justify-end gap-2">
            <GlassButton variant="secondary" type="button" onClick={() => setAdding(false)}>
              Annuler
            </GlassButton>
            <GlassButton type="submit" loading={busy}>
              Enregistrer
            </GlassButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}