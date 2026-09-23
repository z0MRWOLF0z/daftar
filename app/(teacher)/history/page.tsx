import type { Metadata } from "next";
import Link from "next/link";
import { getMyHistory } from "@/lib/actions/teacher";
import { formatDateFR } from "@/lib/utils";
import { GlassCard } from "@/components/glass/glass-card";
import { ArrowRight } from "lucide-react";
import { SessionBadge } from "@/components/session/session-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Historique — Hodhour",
};

export default async function HistoryPage() {
  const history = await getMyHistory();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs text-muted">Historique</p>
        <h1 className="font-display text-2xl font-bold tracking-tight">Mes séances</h1>
      </div>

      {history.length === 0 && (
        <GlassCard className="p-6 text-center text-sm text-muted">
          Aucune séance enregistrée pour l'instant.
        </GlassCard>
      )}

      <div className="flex flex-col gap-2">
        {history.map((h) => (
          <Link key={h.id} href={`/session/${h.id}`}>
            <GlassCard className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:brightness-110">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {h.subjectName} — {h.className}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {formatDateFR(h.date)} · {h.slotLabel}
                </p>
              </div>
              <SessionBadge
                status={h.status === "modifiee_admin" ? "modifiee_admin" : h.status}
                submitted={h.status === "soumise" || h.status === "modifiee_admin"}
              />
            </GlassCard>
          </Link>
        ))}
      </div>
    </div>
  );
}