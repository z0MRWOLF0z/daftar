"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { findAdminByEmail, insertAudit } from "@/lib/db/queries";
import { hashSecret, verifySecret } from "@/lib/auth/keys";
import { checkRateLimit, getClientIp, registerFailure, resetRateLimit } from "@/lib/auth/rate-limit";
import { setAdminSessionCookie, signSession, clearAdminSession } from "@/lib/auth/session";
import { requireAdmin } from "@/lib/auth/admin-session";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface AdminLoginResult {
  ok: boolean;
  error?: string;
  lockSeconds?: number;
}

export async function loginAdmin(
  prevState: AdminLoginResult,
  formData: FormData
): Promise<AdminLoginResult> {
  const parsed = schema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, error: "E-mail ou mot de passe invalide." };
  }

  const ip = getClientIp(await headers());
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return { ok: false, error: "Trop de tentatives. Réessayez plus tard.", lockSeconds: limit.lockSeconds };
  }

  const admin = await findAdminByEmail(parsed.data.email);
  if (!admin) {
    registerFailure(ip);
    return { ok: false, error: "E-mail ou mot de passe invalide." };
  }

  const adminRow = admin as {
    id: string;
    full_name: string;
    password_hash: string;
    role: "super_admin" | "admin";
    is_active: boolean;
  };

  if (!adminRow.is_active) {
    registerFailure(ip);
    return { ok: false, error: "Compte désactivé. Contactez l'administration." };
  }

  const ok = await verifySecret(parsed.data.password, adminRow.password_hash);
  if (!ok) {
    registerFailure(ip);
    await insertAudit({
      actor_type: "admin",
      actor_id: adminRow.id,
      action: "echec_connexion",
      target_table: "admins",
      target_id: adminRow.id,
      detail: { ip },
    }).catch(() => {});
    return { ok: false, error: "E-mail ou mot de passe invalide." };
  }

  resetRateLimit(ip);

  const token = await signSession({
    kind: "admin",
    sub: adminRow.id,
    name: adminRow.full_name,
    role: adminRow.role,
  });
  await setAdminSessionCookie(token);

  await insertAudit({
    actor_type: "admin",
    actor_id: adminRow.id,
    action: "connexion",
    target_table: "admins",
    target_id: adminRow.id,
    detail: { ip },
  }).catch(() => {});

  return { ok: true };
}

export async function logoutAdmin() {
  const session = await requireAdmin().catch(() => null);
  await clearAdminSession();
  if (session) {
    await insertAudit({
      actor_type: "admin",
      actor_id: session.sub,
      action: "deconnexion",
      target_table: "admins",
      target_id: session.sub,
    }).catch(() => {});
  }
}

export async function changeAdminPassword(newPassword: string) {
  const session = await requireAdmin();
  if (newPassword.length < 10) throw new Error("Le mot de passe doit contenir au moins 10 caractères.");
  const hash = await hashSecret(newPassword);
  const { getDb } = await import("@/lib/db/client");
  const res = await getDb().from("admins").update({ password_hash: hash }).eq("id", session.sub);
  if (res.error) throw new Error(`mot de passe : ${res.error.message}`);
}