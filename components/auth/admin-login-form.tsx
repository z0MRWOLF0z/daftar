"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput } from "@/components/glass/glass-input";
import { loginAdmin } from "@/lib/actions/admin-auth";

const initialState = { ok: false } as Awaited<ReturnType<typeof loginAdmin>>;

export function AdminLoginForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(loginAdmin, initialState);

  useEffect(() => {
    if (state?.ok) {
      toast.success("Connexion réussie.");
      router.replace("/admin/dashboard");
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state, router]);

  return (
    <GlassCard className="p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 text-accent">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-lg font-bold">Espace administration</h1>
          <p className="text-xs text-muted">Accès réservé au personnel administratif.</p>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <Field label="Adresse e-mail" htmlFor="email">
          <GlassInput id="email" name="email" type="email" autoComplete="username" required />
        </Field>
        <Field label="Mot de passe" htmlFor="password">
          <GlassInput
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <GlassButton type="submit" loading={pending} className="w-full">
          Se connecter
        </GlassButton>
      </form>
    </GlassCard>
  );
}