import type { Metadata } from "next";
import { LogoMark } from "@/components/logo";

export const metadata: Metadata = {
  title: "Hodhour",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="orb orb-indigo" aria-hidden />
      <div className="orb orb-cyan" aria-hidden />

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-3">
          <LogoMark size="md" />
          <div>
            <p className="font-display text-2xl font-bold tracking-tight">Hodhour</p>
            <p className="text-xs text-muted">Appel numérique du lycée</p>
          </div>
        </div>
        {children}
        <p className="mt-6 text-center text-[11px] text-muted/80">
          Confidentiel — réservé au personnel de l'établissement.
        </p>
      </div>
    </div>
  );
}