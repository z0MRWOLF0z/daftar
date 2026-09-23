"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";
import { Field, GlassInput } from "@/components/glass/glass-input";
import { createSuperAdmin } from "@/lib/actions/setup";

const initialState = { ok: false } as Awaited<ReturnType<typeof createSuperAdmin>>;

export function SetupForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createSuperAdmin, initialState);

  useEffect(() => {
    if (state?.ok) {
      toast.success("Compte administrateur créé. Vous pouvez vous connecter.");
      router.replace("/admin/login");
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state, router]);

  return (
    <GlassCard className="p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-accent">
          <Rocket className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-lg font-bold">Configuration initiale</h1>
          <p className="text-xs text-muted">Créez le premier compte super administrateur.</p>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <Field label="Nom complet" htmlFor="fullName">
          <GlassInput id="fullName" name="fullName" autoComplete="name" required />
        </Field>
        <Field label="Adresse e-mail" htmlFor="email">
          <GlassInput id="email" name="email" type="email" autoComplete="username" required />
        </Field>
        <Field label="Mot de passe" hint="Au moins 10 caractères." htmlFor="password">
          <GlassInput
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </Field>
        <Field label="Secret de configuration" htmlFor="setupSecret">
          <GlassInput
            id="setupSecret"
            name="setupSecret"
            type="password"
            autoComplete="off"
            placeholder="Fourni par l'hébergeur"
            required
          />
        </Field>
        <GlassButton type="submit" loading={pending} className="w-full">
          Créer le compte
        </GlassButton>
      </form>
    </GlassCard>
  );
}