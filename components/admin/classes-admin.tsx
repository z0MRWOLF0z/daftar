"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { createClass, editClass, removeClass } from "@/lib/actions/admin";
import type { getClassesAdminPage } from "@/lib/actions/admin-data";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";

type ClassesData = Awaited<ReturnType<typeof getClassesAdminPage>>;

const NIVE_LABELS: Record<string, string> = {
  "1ère": "1ère année",
  "2ème": "2ème année",
  "3ème": "3ème année",
  "4ème": "4ème année",
};

export function ClassesAdmin({ data }: { data: ClassesData }) {
  const router = useRouter();
  const [classes, setClasses] = useState(data.classes);

  useEffect(() => {
    setClasses(data.classes);
  }, [data]);

  const [editing, setEditing] = useState<(typeof classes)[number] | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const form = editing ?? { id: "", name: "", niveau: "1ère", filiere: null, studentCount: 0 };

  async function submit(formData: FormData) {
    setBusy(true);
    const raw = {
      name: String(formData.get("name") ?? ""),
      niveau: String(formData.get("niveau") ?? "1ère"),
      filiere: formData.get("filiere") ? String(formData.get("filiere")) : null,
    };
    try {
      if (editing) {
        await editClass(editing.id, raw);
        setClasses((prev) =>
          prev.map((c) => (c.id === editing.id ? { ...c, name: raw.name, niveau: raw.niveau, filiere: raw.filiere } : c)),
        );
        toast.success("Classe modifiée.");
      } else {
        await createClass(raw);
        toast.success("Classe créée. Ajoutez ses élèves dans l'onglet Élèves.");
        router.refresh();
      }
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteClass(id: string, name: string) {
    if (!confirm(`Supprimer la classe « ${name} » ? Cette action est définitive.`)) return;
    setBusy(true);
    try {
      await removeClass(id);
      setClasses((prev) => prev.filter((c) => c.id !== id));
      toast.success("Classe supprimée.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Organisez les classes et suivez leurs effectifs.</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Classes</h1>
        </div>
        <GlassButton size="sm" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> Nouvelle classe
        </GlassButton>
      </div>

      {classes.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune classe. Créez votre première classe pour commencer.
        </GlassCard>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((c) => (
          <GlassCard key={c.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface text-accent ring-1 ring-border">
                <GraduationCap className="h-5 w-5" />
              </span>
              <div className="flex gap-1">
                <GlassButton
                  variant="ghost"
                  size="iconSm"
                  aria-label={`Modifier ${c.name}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil className="h-4 w-4" />
                </GlassButton>
                <GlassButton
                  variant="ghost"
                  size="iconSm"
                  aria-label={`Supprimer ${c.name}`}
                  className="text-muted hover:text-danger"
                  disabled={busy}
                  onClick={() => deleteClass(c.id, c.name)}
                >
                  <Trash2 className="h-4 w-4" />
                </GlassButton>
              </div>
            </div>
            <p className="mt-3 font-display text-lg font-bold">{c.name}</p>
            <p className="text-xs text-muted">
              {NIVE_LABELS[c.niveau] ?? c.niveau}
              {c.filiere ? ` · ${c.filiere}` : ""}
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              <Users className="h-4 w-4" /> {c.studentCount} élève{c.studentCount > 1 ? "s" : ""} actif
              {c.studentCount > 1 ? "s" : ""}
            </p>
          </GlassCard>
        ))}
      </div>

      <Modal
        open={creating || Boolean(editing)}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        title={editing ? "Modifier la classe" : "Nouvelle classe"}
      >
        <form action={submit} className="flex flex-col gap-4">
          <Field label="Nom de la classe" hint="Ex : 3ème B — Sciences expérimentales" htmlFor="name">
            <GlassInput id="name" name="name" defaultValue={form.name} required />
          </Field>
          <Field label="Niveau" htmlFor="niveau">
            <GlassSelect id="niveau" name="niveau" defaultValue={form.niveau}>
              <option value="1ère">1ère année</option>
              <option value="2ème">2ème année</option>
              <option value="3ème">3ème année</option>
              <option value="4ème">4ème année</option>
            </GlassSelect>
          </Field>
          <Field label="Filière (optionnel)" hint="Ex : Sciences, Lettres, Économie…" htmlFor="filiere">
            <GlassInput id="filiere" name="filiere" defaultValue={form.filiere ?? ""} />
          </Field>
          <div className="flex justify-end gap-2">
            <GlassButton
              variant="secondary"
              type="button"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Annuler
            </GlassButton>
            <GlassButton type="submit" loading={busy}>
              {editing ? "Enregistrer" : "Créer la classe"}
            </GlassButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}