"use client";

import { useState } from "react";
import {
  CalendarDays,
  ClipboardPaste,
  GraduationCap,
  KeySquare,
  Palette,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  SunMedium,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  addHoliday,
  bulkAddSubjects,
  createAcademicYear,
  createAdminAccount,
  createSubject,
  deactivateAdmin,
  makeYearCurrent,
  removeHoliday,
  removeSubject,
  renameSubjectName,
  saveActiveDays,
  savePeriodSlots,
  saveTermDates,
} from "@/lib/actions/admin";
import type { getSettingsAdminPage } from "@/lib/actions/admin-data";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";
import { formatDateFR } from "@/lib/utils";
import { cn } from "@/lib/utils";

type SettingsData = Awaited<ReturnType<typeof getSettingsAdminPage>>;

type SlotShape = { id?: string; label: string; startTime: string; endTime: string; isBreak: boolean };

export function SettingsAdmin({ data }: { data: SettingsData }) {
  const [currentYear, setCurrentYear] = useState(data.currentYear);
  const [years, setYears] = useState(data.years);
  const [terms, setTerms] = useState<{ number: number; start_date: string; end_date: string }[]>(data.terms.length ? data.terms : [
    { number: 1, start_date: "", end_date: "" },
    { number: 2, start_date: "", end_date: "" },
    { number: 3, start_date: "", end_date: "" },
  ]);
  const [slots, setSlots] = useState<SlotShape[]>(
    data.slots.length ? data.slots.map((s) => ({ id: s.id, label: s.label, startTime: s.startTime, endTime: s.endTime, isBreak: s.isBreak })) : [],
  );
  const [activeDays, setActiveDays] = useState<Record<number, boolean>>(data.activeDays);
  const [subjects, setSubjects] = useState(data.subjects);
  const [holidays, setHolidays] = useState(data.holidays);
  const [admins, setAdmins] = useState(data.admins);
  const [subjectPasteOpen, setSubjectPasteOpen] = useState(false);
  const [subjectPasteRaw, setSubjectPasteRaw] = useState("");
  const [busy, setBusy] = useState(false);

  const isSuper = data.currentRole === "super_admin";

  // ---------------- Année scolaire ----------------
  async function createYear(formData: FormData) {
    setBusy(true);
    try {
      const res = await createAcademicYear({
        label: String(formData.get("label") ?? ""),
        startDate: String(formData.get("startDate") ?? ""),
        endDate: String(formData.get("endDate") ?? ""),
        terms: [1, 2, 3].map((n) => ({
          number: n,
          start: String(formData.get(`t${n}start`) ?? ""),
          end: String(formData.get(`t${n}end`) ?? ""),
        })),
      });
      await makeYearCurrent(res.yearId);
      toast.success("Année scolaire créée et définie comme année courante.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function saveYearTerms(formData: FormData) {
    if (!currentYear) return;
    setBusy(true);
    try {
      await saveTermDates({
        yearId: currentYear.id,
        terms: [1, 2, 3].map((n) => ({
          number: n,
          start: String(formData.get(`t${n}start`) ?? ""),
          end: String(formData.get(`t${n}end`) ?? ""),
        })),
      });
      toast.success("Dates des trimestres enregistrées.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function setCurrent(id: string, label: string) {
    setBusy(true);
    try {
      await makeYearCurrent(id);
      setYears((prev) => prev.map((y) => ({ ...y, isCurrent: y.id === id })));
      setCurrentYear({ id, label });
      toast.success("Année courante mise à jour.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  // ---------------- Grille des séances ----------------
  function addSlotRow() {
    setSlots((prev) => [...prev, { label: "", startTime: "", endTime: "", isBreak: false }]);
  }

  function updateSlot(i: number, patch: Partial<SlotShape>) {
    setSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  async function saveSlots() {
    if (slots.length === 0) {
      toast.error("Ajoutez au moins un créneau.");
      return;
    }
    for (const [i, s] of slots.entries()) {
      if (!s.label || !s.startTime || !s.endTime) {
        toast.error(`Créneau #${i + 1} incomplet.`);
        return;
      }
      if (s.endTime <= s.startTime) {
        toast.error(`« ${s.label} » : l'heure de fin doit être après l'heure de début.`);
        return;
      }
    }
    setBusy(true);
    try {
      await savePeriodSlots(
        slots.map((s, i) => ({
          label: s.label,
          start_time: s.startTime,
          end_time: s.endTime,
          order_index: i,
          is_break: s.isBreak,
        })),
      );
      toast.success("Grille des séances enregistrée.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function saveDays() {
    const active = Object.entries(activeDays).filter(([, v]) => v).map(([k]) => Number(k));
    setBusy(true);
    try {
      await saveActiveDays(active);
      toast.success("Jours ouvrés enregistrés.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  // ---------------- Matières ----------------
  async function addSubject(formData: FormData) {
    setBusy(true);
    try {
      await createSubject(String(formData.get("name") ?? ""));
      toast.success("Matière ajoutée.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function renameSubject(subjectId: string, current: string) {
    const name = prompt("Nouveau nom de la matière :", current);
    if (!name || name === current) return;
    try {
      await renameSubjectName(subjectId, name);
      setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, name } : s)));
      toast.success("Matière renommée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Renommage impossible.");
    }
  }

  async function deleteSubject(id: string, name: string) {
    if (!confirm(`Supprimer la matière « ${name} » ?`)) return;
    try {
      await removeSubject(id);
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      toast.success("Matière supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function commitSubjectPaste() {
    const names = subjectPasteRaw
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) {
      toast.error("Collez au moins une matière.");
      return;
    }
    setBusy(true);
    try {
      const res = await bulkAddSubjects(names);
      toast.success(
        res.added > 0
          ? `${res.added} matière(s) ajoutée(s).${res.skipped > 0 ? ` ${res.skipped} déjà existante(s) ignorée(s).` : ""}`
          : "Toutes les matières collées existent déjà.",
      );
      setSubjectPasteOpen(false);
      setSubjectPasteRaw("");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }

  // ---------------- Vacances ----------------
  async function addHolidayAction(formData: FormData) {
    setBusy(true);
    try {
      await addHoliday({
        label: String(formData.get("label") ?? ""),
        startDate: String(formData.get("startDate") ?? ""),
        endDate: String(formData.get("endDate") ?? ""),
      });
      toast.success("Période de congé ajoutée.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeHolidayAction(id: string) {
    try {
      await removeHoliday(id);
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      toast.success("Période supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  // ---------------- Administrateurs ----------------
  async function createAdmin(formData: FormData) {
    setBusy(true);
    try {
      await createAdminAccount({
        fullName: String(formData.get("fullName") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
        role: (formData.get("role") as "admin" | "super_admin") === "super_admin" ? "super_admin" : "admin",
      });
      toast.success("Compte administrateur créé.");
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleAdmin(id: string, active: boolean) {
    try {
      await deactivateAdmin(id, !active);
      setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, isActive: !active } : a)));
      toast.success(active ? "Compte désactivé." : "Compte réactivé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function changePassword(formData: FormData) {
    setBusy(true);
    try {
      const { changeAdminPassword } = await import("@/lib/actions/admin-auth");
      await changeAdminPassword(String(formData.get("newPassword") ?? ""));
      toast.success("Mot de passe modifié.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-muted">Configuration générale</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Paramètres</h1>
      </div>

      {/* Année scolaire */}
      <Section icon={<CalendarDays />} title="Année scolaire et trimestres">
        {!currentYear ? (
          <form action={createYear} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Libellé" hint="Ex : 2026-2027" htmlFor="label">
                <GlassInput id="label" name="label" placeholder="2026-2027" required />
              </Field>
              <Field label="Début" htmlFor="startDate">
                <GlassInput id="startDate" name="startDate" type="date" required />
              </Field>
              <Field label="Fin" htmlFor="endDate">
                <GlassInput id="endDate" name="endDate" type="date" required />
              </Field>
            </div>
            <YearTermInputs prefix="" />
            <GlassButton type="submit" loading={busy} className="self-start">
              <Plus className="h-4 w-4" /> Créer l'année scolaire
            </GlassButton>
          </form>
        ) : (
          <form action={saveYearTerms} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                Année courante : {currentYear.label}
              </span>
              <GlassSelect
                value=""
                onChange={(e) => {
                  const y = years.find((x) => x.id === e.target.value);
                  if (y) void setCurrent(y.id, y.label);
                }}
                className="max-w-44"
              >
                <option value="">— Changer d'année —</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id} disabled={y.isCurrent}>
                    {y.label}
                  </option>
                ))}
              </GlassSelect>
            </div>
            <YearTermInputs prefix="" values={terms.map((t) => ({ start: t.start_date, end: t.end_date }))} />
            <GlassButton type="submit" loading={busy} className="self-start">
              <Save className="h-4 w-4" /> Enregistrer les trimestres
            </GlassButton>
          </form>
        )}
        {years.length > 0 && (
          <p className="mt-3 text-[11px] text-muted">
            Années : {years.map((y) => y.label).join(" · ")}
          </p>
        )}
      </Section>

      {/* Grille des séances */}
      <Section icon={<GraduationCap />} title="Grille des séances">
        <p className="mt-1 text-xs text-muted">
          Définissez les créneaux de la journée. Les récréations ne déclenchent pas d'appel.
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {slots.length === 0 && (
            <p className="rounded-xl border border-dashed border-border-strong px-3 py-4 text-center text-xs text-muted">
              Aucun créneau défini. Ajoutez la grille type : 8h-9h, 9h-10h, récréation 10h-10h30…
            </p>
          )}
          {slots.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2">
              <GlassInput
                value={s.label}
                placeholder="Libellé"
                aria-label={`Libellé créneau ${i + 1}`}
                onChange={(e) => updateSlot(i, { label: e.target.value })}
              />
              <input
                type="time"
                value={s.startTime}
                aria-label={`Début créneau ${i + 1}`}
                className="glass-strong h-11 rounded-xl px-2 text-sm text-foreground focus:outline-none"
                onChange={(e) => updateSlot(i, { startTime: e.target.value })}
              />
              <span className="text-xs text-muted">→</span>
              <input
                type="time"
                value={s.endTime}
                aria-label={`Fin créneau ${i + 1}`}
                className="glass-strong h-11 rounded-xl px-2 text-sm text-foreground focus:outline-none"
                onChange={(e) => updateSlot(i, { endTime: e.target.value })}
              />
              <div className="flex items-center gap-1">
                <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted">
                  <input
                    type="checkbox"
                    checked={s.isBreak}
                    onChange={(e) => updateSlot(i, { isBreak: e.target.checked })}
                    className="h-4 w-4 rounded accent-accent"
                  />
                  Récré
                </label>
                <GlassButton
                  variant="ghost"
                  size="iconSm"
                  className="text-muted hover:text-danger"
                  aria-label={`Supprimer le créneau ${i + 1}`}
                  onClick={() => setSlots((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </GlassButton>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <GlassButton variant="outline" size="sm" onClick={addSlotRow}>
              <Plus className="h-4 w-4" /> Ajouter un créneau
            </GlassButton>
            <GlassButton size="sm" loading={busy} onClick={saveSlots}>
              <Save className="h-4 w-4" /> Enregistrer la grille
            </GlassButton>
          </div>
        </div>
      </Section>

      {/* Jours ouvrés */}
      <Section icon={<SunMedium />} title="Jours ouvrés">
        <div className="mt-3 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const labels: Record<number, string> = { 1: "Lundi", 2: "Mardi", 3: "Mercredi", 4: "Jeudi", 5: "Vendredi", 6: "Samedi", 7: "Dimanche" };
            return (
              <button
                key={d}
                type="button"
                onClick={() => setActiveDays((prev) => ({ ...prev, [d]: !prev[d] }))}
                className={cn(
                  "rounded-xl border px-3 py-2 text-sm font-medium transition-colors",
                  activeDays[d]
                    ? "border-accent/50 bg-accent/15 text-accent"
                    : "border-border-strong bg-surface text-muted",
                )}
              >
                {labels[d]}
              </button>
            );
          })}
        </div>
        <GlassButton size="sm" className="mt-3" loading={busy} onClick={saveDays}>
          <Save className="h-4 w-4" /> Enregistrer les jours
        </GlassButton>
      </Section>

      {/* Matières */}
      <Section icon={<KeySquare />} title="Matières">
        <form action={addSubject} className="mt-3 flex max-w-md gap-2">
          <GlassInput name="name" placeholder="Ex : Mathématiques" required />
          <GlassButton type="submit" loading={busy} className="shrink-0">
            <Plus className="h-4 w-4" /> Ajouter
          </GlassButton>
          <GlassButton type="button" variant="secondary" className="shrink-0" onClick={() => setSubjectPasteOpen(true)}>
            <ClipboardPaste className="h-4 w-4" /> Coller une liste
          </GlassButton>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm"
            >
              {s.name}
              <button
                type="button"
                aria-label={`Renommer ${s.name}`}
                className="text-muted hover:text-accent"
                onClick={() => renameSubject(s.id, s.name)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Supprimer ${s.name}`}
                className="text-muted hover:text-danger"
                onClick={() => deleteSubject(s.id, s.name)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          {subjects.length === 0 && (
            <p className="text-xs text-muted">Aucune matière pour l'instant.</p>
          )}
        </div>
      </Section>

      {/* Vacances */}
      <Section icon={<Palette />} title="Vacances et jours fériés">
        <form action={addHolidayAction} className="mt-3 grid max-w-2xl gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <GlassInput name="label" placeholder="Libellé (ex : Vacances de printemps)" required />
          <GlassInput name="startDate" type="date" aria-label="Début des congés" required />
          <GlassInput name="endDate" type="date" aria-label="Fin des congés" required />
          <GlassButton type="submit" loading={busy} className="shrink-0">
            <Plus className="h-4 w-4" /> Ajouter
          </GlassButton>
        </form>
        <div className="mt-3 flex flex-col gap-2">
          {holidays.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2">
              <p className="text-sm">
                <span className="font-medium">{h.label}</span>
                <span className="ml-2 text-xs text-muted">
                  {formatDateFR(h.startDate)} → {formatDateFR(h.endDate)}
                </span>
              </p>
              <GlassButton
                variant="ghost"
                size="iconSm"
                className="text-muted hover:text-danger"
                aria-label={`Supprimer ${h.label}`}
                onClick={() => removeHolidayAction(h.id)}
              >
                <Trash2 className="h-4 w-4" />
              </GlassButton>
            </div>
          ))}
          {holidays.length === 0 && <p className="text-xs text-muted">Aucun congé déclaré.</p>}
        </div>
      </Section>

      {/* Administrateurs */}
      <Section icon={<ShieldCheck />} title="Administrateurs">
        <p className="mt-1 text-xs text-muted">
          Compte courant : {isSuper ? "super admin" : "administrateur"} — les opérations sensibles
          sont réservées au super admin.
        </p>
        {isSuper && (
          <form action={createAdmin} className="mt-3 grid max-w-3xl gap-3 sm:grid-cols-[1fr_1fr_1fr_auto_auto]">
            <GlassInput name="fullName" placeholder="Nom complet" required />
            <GlassInput name="email" type="email" placeholder="E-mail" required />
            <GlassInput name="password" type="password" placeholder="Mot de passe (10+ car.)" minLength={10} required />
            <GlassSelect name="role" className="h-11">
              <option value="admin">Admin</option>
              <option value="super_admin">Super admin</option>
            </GlassSelect>
            <GlassButton type="submit" loading={busy} className="shrink-0">
              <Plus className="h-4 w-4" /> Créer
            </GlassButton>
          </form>
        )}
        <div className="mt-3 flex flex-col gap-2">
          {admins.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2">
              <div>
                <p className="text-sm font-medium">
                  {a.fullName}
                  <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    {a.role === "super_admin" ? "Super admin" : "Admin"}
                  </span>
                </p>
                <p className="text-xs text-muted">{a.email}</p>
              </div>
              {isSuper && (
                <GlassButton
                  variant={a.isActive ? "outline" : "ghost"}
                  size="sm"
                  onClick={() => toggleAdmin(a.id, a.isActive)}
                >
                  {a.isActive ? "Désactiver" : "Réactiver"}
                </GlassButton>
              )}
            </div>
          ))}
        </div>
      </Section>

      {/* Mot de passe */}
      <Section icon={<KeySquare />} title="Mon mot de passe">
        <form action={changePassword} className="mt-3 flex max-w-md gap-2">
          <GlassInput
            name="newPassword"
            type="password"
            placeholder="Nouveau mot de passe (10 caractères min.)"
            minLength={10}
            required
          />
          <GlassButton type="submit" loading={busy} className="shrink-0">
            <Save className="h-4 w-4" /> Mettre à jour
          </GlassButton>
        </form>
      </Section>

      {/* Collage des matières */}
      <Modal open={subjectPasteOpen} onClose={() => setSubjectPasteOpen(false)} title="Coller une liste de matières">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Collez une liste de matières — une par ligne, ou séparées par des virgules ou des points-virgules.
            Les matières déjà existantes sont ignorées.
          </p>
          <GlassTextarea
            value={subjectPasteRaw}
            onChange={(e) => setSubjectPasteRaw(e.target.value)}
            rows={6}
            placeholder={"Mathématiques\nPhysique-Chimie\nSVT\nHistoire\nInformatique"}
          />
          <div className="flex justify-end gap-2">
            <GlassButton variant="secondary" type="button" onClick={() => setSubjectPasteOpen(false)}>
              Annuler
            </GlassButton>
            <GlassButton onClick={commitSubjectPaste} loading={busy}>
              Ajouter les matières
            </GlassButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <GlassCard className="p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-accent ring-1 ring-border">
          {icon}
        </span>
        <h2 className="font-display text-base font-semibold">{title}</h2>
      </div>
      {children}
    </GlassCard>
  );
}

function YearTermInputs({
  prefix,
  values,
}: {
  prefix: string;
  values?: { start: string; end: string }[];
}) {
  const labels = ["Premier trimestre", "Deuxième trimestre", "Troisième trimestre"];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((n) => (
        <div key={n} className="rounded-xl bg-surface p-3">
          <p className="mb-2 text-xs font-medium text-muted">{labels[n]}</p>
          <div className="flex gap-2">
            <GlassInput
              name={`${prefix}t${n + 1}start`}
              type="date"
              aria-label={`Début ${labels[n]}`}
              defaultValue={values?.[n]?.start}
              required
            />
            <GlassInput
              name={`${prefix}t${n + 1}end`}
              type="date"
              aria-label={`Fin ${labels[n]}`}
              defaultValue={values?.[n]?.end}
              required
            />
          </div>
        </div>
      ))}
    </div>
  );
}