import type { Metadata } from "next";
import { listAudit } from "@/lib/db/queries";
import { formatDateTimeFR } from "@/lib/utils";
import { GlassCard } from "@/components/glass/glass-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal — Hodhour",
};

const ACTION_LABELS: Record<string, string> = {
  connexion: "Connexion",
  deconnexion: "Déconnexion",
  echec_connexion: "Échec de connexion",
  ouverture_seance: "Ouverture de séance",
  soumission_seance: "Soumission de l'appel",
  modification_seance: "Modification d'une séance soumise",
  creer_enseignant: "Création d'enseignant",
  desactivation_enseignant: "Désactivation d'enseignant",
  creation_classe: "Création de classe",
  import_eleves: "Import d'élèves",
};

export default async function JournalPage() {
  let logs: { id: string; actor_type: string; actor_id: string; action: string; target_table: string | null; target_id: string | null; detail: unknown; created_at: string }[] = [];
  try {
    logs = (await listAudit(200)) as typeof logs;
  } catch {
    logs = [];
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs text-muted">Traçabilité</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Journal d'audit</h1>
      </div>

      {logs.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">Aucune activité enregistrée.</GlassCard>
      )}

      <div className="flex flex-col gap-2">
        {logs.map((l) => (
          <GlassCard key={l.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {ACTION_LABELS[l.action] ?? l.action}
                <span
                  className={
                    "ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                    (l.actor_type === "admin"
                      ? "bg-violet-500/15 text-violet-400"
                      : "bg-info-soft text-info")
                  }
                >
                  {l.actor_type === "admin" ? "Admin" : "Enseignant"}
                </span>
              </p>
              {l.target_table && (
                <p className="mt-0.5 text-xs text-muted">
                  Cible : {l.target_table}
                  {l.target_id ? ` (${l.target_id})` : ""}
                </p>
              )}
              {Boolean(l.detail) && (
                <pre className="mt-1 overflow-x-auto text-[10px] text-muted/80">
                  {JSON.stringify(l.detail)}
                </pre>
              )}
            </div>
            <p className="shrink-0 text-right text-[11px] text-muted">{formatDateTimeFR(l.created_at)}</p>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}