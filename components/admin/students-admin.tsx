"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileUp, Pencil, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { importStudents, removeStudent, toggleStudentActive, updateStudentInfo } from "@/lib/actions/admin";
import type { getStudentsAdminPage } from "@/lib/actions/admin-data";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";

type StudentsData = Awaited<ReturnType<typeof getStudentsAdminPage>>;

export function StudentsAdmin({ data }: { data: StudentsData }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [students, setStudents] = useState(data.students);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<(typeof students)[number] | null>(null);

  useEffect(() => {
    setStudents(data.students);
  }, [data]);

  const selectClass = (v: string) => {
    const p = new URLSearchParams(searchParams.toString());
    if (v && v !== "all") p.set("classe", v);
    else p.delete("classe");
    router.push(`/admin/eleves?${p.toString()}`);
  };

  async function handleImport(formData: FormData) {
    setBusy(true);
    const classId = String(formData.get("classId") ?? "");
    const text = String(formData.get("text") ?? "");
    const group = formData.get("groupLabel") ? String(formData.get("groupLabel")) : null;
    try {
      const res = await importStudents(classId, text, group);
      toast.success(`${res.count} élève${res.count > 1 ? "s" : ""} importé${res.count > 1 ? "s" : ""}.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(formData: FormData) {
    if (!editing) return;
    setBusy(true);
    try {
      await updateStudentInfo(editing.id, {
        firstName: String(formData.get("firstName") ?? ""),
        lastName: String(formData.get("lastName") ?? ""),
        matricule: formData.get("matricule") ? String(formData.get("matricule")) : null,
        groupLabel: formData.get("groupLabel") ? String(formData.get("groupLabel")) : null,
      });
      toast.success("Élève modifié.");
      setEditing(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(s: (typeof students)[number]) {
    try {
      await toggleStudentActive(s.id, !s.isActive);
      setStudents((prev) => prev.map((x) => (x.id === s.id ? { ...x, isActive: !s.isActive } : x)));
      toast.success(s.isActive ? "Élève désactivé." : "Élève réactivé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Supprimer définitivement ${name} ?`)) return;
    try {
      await removeStudent(id);
      setStudents((prev) => prev.filter((x) => x.id !== id));
      toast.success("Élève supprimé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-muted">Importez les listes d'élèves par collage et gérez les groupes.</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Élèves</h1>
      </div>

      {/* Filtre */}
      <div className="flex items-center gap-2">
        <GlassSelect
          value={data.selected}
          onChange={(e) => selectClass(e.target.value)}
          aria-label="Filtrer par classe"
          className="max-w-64"
        >
          <option value="all">Toutes les classes</option>
          {data.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </GlassSelect>
        <span className="text-xs text-muted">{students.length} élève{students.length > 1 ? "s" : ""}</span>
      </div>

      {/* Import */}
      <GlassCard className="p-5">
        <h2 className="font-display text-base font-semibold">Importer des élèves</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Collez une liste : « Nom, Prénom » (1 par ligne), « Matricule, Nom, Prénom », ou des noms
          séparés par des espaces.
        </p>
        <form action={handleImport} className="mt-3 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Classe cible" htmlFor="importClass">
              <GlassSelect id="importClass" name="classId" defaultValue={data.selected !== "all" ? data.selected : ""} required>
                <option value="">— Choisir une classe —</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </GlassSelect>
            </Field>
            <Field label="Groupe (optionnel)" hint="Ex : Groupe A ou 1/2" htmlFor="groupLabel">
              <GlassInput id="groupLabel" name="groupLabel" />
            </Field>
          </div>
          <Field label="Liste des élèves" htmlFor="text">
            <GlassTextarea
              id="text"
              name="text"
              rows={6}
              placeholder={"Ben Salah, Karim\nTrabelsi, Sonia\nHammami, Youssef"}
              required
            />
          </Field>
          <GlassButton type="submit" loading={busy} className="self-start">
            <FileUp className="h-4 w-4" /> Importer
          </GlassButton>
        </form>
      </GlassCard>

      {/* Liste */}
      <GlassCard className="divide-y divide-border/60">
        {students.length === 0 && (
          <p className="px-5 py-6 text-sm text-muted">Aucun élève dans cette sélection.</p>
        )}
        {students.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl " +
                  (s.isActive ? "bg-surface text-accent" : "bg-surface text-muted opacity-50")
                }
              >
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className={s.isActive ? "truncate text-sm font-semibold" : "truncate text-sm font-semibold text-muted line-through"}>
                  {s.lastName} {s.firstName}
                </p>
                <p className="text-xs text-muted">
                  {s.className}
                  {s.matricule ? ` · ${s.matricule}` : ""}
                  {s.groupLabel ? ` · Groupe ${s.groupLabel}` : ""}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <GlassButton variant="ghost" size="iconSm" aria-label={`Modifier ${s.lastName}`} onClick={() => setEditing(s)}>
                <Pencil className="h-4 w-4" />
              </GlassButton>
              <GlassButton
                variant="ghost"
                size="iconSm"
                className="text-muted"
                onClick={() => toggleActive(s)}
              >
                {s.isActive ? "Désactiver" : "Réactiver"}
              </GlassButton>
              <GlassButton
                variant="ghost"
                size="iconSm"
                className="text-muted hover:text-danger"
                onClick={() => remove(s.id, `${s.lastName} ${s.firstName}`)}
              >
                <Trash2 className="h-4 w-4" />
              </GlassButton>
            </div>
          </div>
        ))}
      </GlassCard>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Modifier l'élève">
        {editing && (
          <form action={submitEdit} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nom" htmlFor="lastName">
                <GlassInput id="lastName" name="lastName" defaultValue={editing.lastName} required />
              </Field>
              <Field label="Prénom" htmlFor="firstName">
                <GlassInput id="firstName" name="firstName" defaultValue={editing.firstName} required />
              </Field>
            </div>
            <Field label="Matricule (optionnel)" htmlFor="matricule">
              <GlassInput id="matricule" name="matricule" defaultValue={editing.matricule ?? ""} />
            </Field>
            <Field label="Groupe (optionnel)" htmlFor="editGroup">
              <GlassInput id="editGroup" name="groupLabel" defaultValue={editing.groupLabel ?? ""} />
            </Field>
            <div className="flex justify-end gap-2">
              <GlassButton variant="secondary" type="button" onClick={() => setEditing(null)}>
                Annuler
              </GlassButton>
              <GlassButton type="submit" loading={busy} disabled={!editing}>
                Enregistrer
              </GlassButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}