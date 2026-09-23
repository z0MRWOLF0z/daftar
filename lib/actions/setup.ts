"use server";

import { z } from "zod";
import { countAdmins, insertAdmin } from "@/lib/db/queries";
import { hashSecret } from "@/lib/auth/keys";

const schema = z.object({
  fullName: z.string().min(3, "Le nom est trop court.").max(120),
  email: z.string().email("Adresse e-mail invalide."),
  password: z.string().min(10, "Le mot de passe doit contenir au moins 10 caractères."),
  setupSecret: z.string().min(1),
});

export interface SetupResult {
  ok: boolean;
  error?: string;
}

export async function isSetupNeeded(): Promise<boolean> {
  const n = await countAdmins();
  return n === 0;
}

export async function createSuperAdmin(prevState: SetupResult, formData: FormData): Promise<SetupResult> {
  const parsed = schema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    setupSecret: String(formData.get("setupSecret") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  if (await isSetupNeeded() === false) {
    return { ok: false, error: "Un compte administrateur existe déjà." };
  }

  const expected = process.env.SETUP_SECRET;
  if (!expected) {
    return { ok: false, error: "Le secret de configuration n'est pas défini sur le serveur." };
  }
  if (parsed.data.setupSecret !== expected) {
    return { ok: false, error: "Le secret de configuration est incorrect." };
  }

  const passwordHash = await hashSecret(parsed.data.password);
  await insertAdmin({
    full_name: parsed.data.fullName,
    email: parsed.data.email.toLowerCase(),
    password_hash: passwordHash,
    role: "super_admin",
  });

  return { ok: true };
}