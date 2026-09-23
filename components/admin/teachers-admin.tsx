"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound, Phone, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { createTeacher, toggleTeacherActive } from "@/lib/actions/admin";
import type { getTeachersAdminPage } from "@/lib/actions/admin-data";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput } from "@/components/glass/glass-input";
import { Modal } from "@/components/glass/modal";
import { useQR } from "@/components/glass/use-qr";

type TeachersData = Awaited<ReturnType<typeof getTeachersAdminPage>>;

export function TeachersAdmin({ data }: { data: TeachersData }) {
  const [teachers, setTeachers] = useState(data.teachers);
  const [created, setCreated] = useState<{ name: string; key: string } | null>(null);
  const [qrsrc, setQrsrc] = useState<string | null>(null);
  const generateQR = useQR();
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setTeachers(data.teachers);
  }, [data]);

  useEffect(() => {
    if (!created) return;
    let mounted = true;
    generateQR(`daftar:${created.key}`).then((url) => {
      if (mounted) setQrsrc(url);
    });
    return () => {
      mounted = false;
    };
  }, [created, generateQR]);

  async function handleCreate(formData: FormData) {
    setCreating(true);
    try {
      const res = await createTeacher({
        fullName: String(formData.get("fullName") ?? ""),
        phone: formData.get("phone") ? String(formData.get("phone")) : null,
      });
      setCreated({ name: String(formData.get("fullName")), key: res.key });
      toast.success("Enseignant créé. La clé ne s'affichera qu'une seule fois !");
      formData.set("fullName", "");
      formData.set("phone", "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Création impossible.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    setBusyId(id);
    try {
      await toggleTeacherActive(id, active);
      setTeachers((prev) => prev.map((t) => (t.id === id ? { ...t, isActive: active } : t)));
      toast.success(active ? "Compte réactivé." : "Compte désactivé.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  }

  function copyKey() {
    if (!created) return;
    void navigator.clipboard.writeText(created.key);
    toast.success("Clé copiée dans le presse-papiers.");
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs text-muted">Créez les enseignants et générez leurs clés d'accès QR.</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Enseignants</h1>
      </div>

      {/* Création */}
      <GlassCard className="p-5">
        <h2 className="font-display text-base font-semibold">Créer un compte enseignant</h2>
        <p className="mt-1 text-xs text-muted">
          Une clé d'accès unique ({`PROF-XXXX-XXXX-XXXX`}) est générée et ne sera affichée qu'une
          seule fois. Imprimez le QR code et remettez-le à l'enseignant.
        </p>
        <form action={handleCreate} className="mt-4 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom complet" hint="Ex : Karim Ben Salah" htmlFor="fullName">
              <GlassInput id="fullName" name="fullName" required autoComplete="off" />
            </Field>
            <Field label="Téléphone (optionnel)" htmlFor="phone">
              <GlassInput id="phone" name="phone" type="tel" inputMode="tel" />
            </Field>
          </div>
          <GlassButton type="submit" loading={creating} className="self-start">
            <KeyRound className="h-4 w-4" />
            Générer la clé d'accès
          </GlassButton>
        </form>

        {created && (
          <div className="mt-4 rounded-xl border border-success/40 bg-success-soft p-4">
            <p className="text-sm font-semibold text-success">Clé générée pour {created.name}</p>
            <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
              {qrsrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrsrc}
                  alt={`QR code de la clé de ${created.name}`}
                  className="h-28 w-28 rounded-lg bg-white p-1"
                />
              )}
              <div className="flex-1">
                <p className="font-mono text-lg font-bold tracking-wider">{created.key}</p>
                <p className="mt-1 text-[11px] text-muted">
                  La clé n'est affichée qu'une seule fois. Elle permet de se connecter et de
                  récupérer l'emploi du temps.
                </p>
                <GlassButton size="sm" variant="outline" className="mt-2" onClick={copyKey}>
                  <Copy className="h-4 w-4" /> Copier
                </GlassButton>
              </div>
            </div>
            <div className="mt-3">
              <GlassButton size="sm" variant="secondary" onClick={() => setCreated(null)}>
                Fermer
              </GlassButton>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Liste */}
      <GlassCard className="divide-y divide-border/60">
        <div className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted">
          {teachers.length} enseignant{teachers.length > 1 ? "s" : ""}
        </div>
        {teachers.length === 0 && (
          <p className="px-5 py-6 text-sm text-muted">Aucun enseignant pour l'instant.</p>
        )}
        {teachers.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-accent">
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-sm font-semibold">
                  {t.fullName}
                  {t.accessKeyDisplay && (
                    <code className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                      {t.accessKeyDisplay}
                    </code>
                  )}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted">
                  <Phone className="h-3 w-3" />
                  {t.phone ?? "Sans téléphone"}
                </p>
              </div>
            </div>
            <GlassButton
              variant={t.isActive ? "outline" : "ghost"}
              size="sm"
              loading={busyId === t.id}
              onClick={() => toggleActive(t.id, !t.isActive)}
            >
              {t.isActive ? "Désactiver" : "Réactiver"}
            </GlassButton>
          </div>
        ))}
      </GlassCard>
    </div>
  );
}