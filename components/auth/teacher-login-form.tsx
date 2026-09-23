"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, QrCode, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput } from "@/components/glass/glass-input";
import { loginTeacher } from "@/lib/actions/teacher-auth";
import { QRScannerModal } from "@/components/auth/qr-scanner";

const initialState = { ok: false } as Awaited<ReturnType<typeof loginTeacher>>;

export function TeacherLoginForm() {
  const router = useRouter();
  const [scannerOpen, setScannerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [state, formAction, pending] = useActionState(loginTeacher, initialState);

  useEffect(() => {
    if (state?.ok) {
      toast.success("Connexion réussie. Bienvenue !");
      router.replace("/dashboard");
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state, router]);

  function onScan(key: string) {
    if (inputRef.current) inputRef.current.value = key;
    setScannerOpen(false);
  }

  return (
    <GlassCard className="p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 text-accent">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-lg font-bold">Connexion enseignant</h1>
          <p className="text-xs text-muted">Saisissez votre clé d'accès personnel.</p>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <Field
          label="Clé d'accès"
          hint="Format : PROF-XXXX-XXXX-XXXX (La casse n'a pas d'importance)."
          htmlFor="key"
        >
          <GlassInput
            id="key"
            ref={inputRef}
            name="rawKey"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="PROF-XXXX-XXXX-XXXX"
            required
          />
        </Field>
        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Verrouillage automatique après 5 échecs.
        </div>
        <GlassButton type="submit" loading={pending} className="w-full">
          Se connecter
        </GlassButton>
      </form>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted">ou</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <GlassButton variant="secondary" className="mt-4 w-full" onClick={() => setScannerOpen(true)}>
        <QrCode className="h-4 w-4" />
        Scanner un QR code
      </GlassButton>

      {scannerOpen && <QRScannerModal onClose={() => setScannerOpen(false)} onScan={onScan} />}
    </GlassCard>
  );
}