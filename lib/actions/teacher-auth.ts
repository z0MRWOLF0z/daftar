"use server";

import { headers } from "next/headers";
import { listTeachers, insertAudit } from "@/lib/db/queries";
import { accessKeyToComparisonString, normalizeAccessKey, verifySecret } from "@/lib/auth/keys";
import { checkRateLimit, getClientIp, registerFailure, resetRateLimit } from "@/lib/auth/rate-limit";
import { setTeacherSessionCookie, signSession, clearTeacherSession } from "@/lib/auth/session";
import { requireTeacher } from "@/lib/auth/teacher-session";

export interface LoginResult {
  ok: boolean;
  error?: string;
  lockSeconds?: number;
  remaining?: number;
}

export async function loginTeacher(prevState: LoginResult, formData: FormData): Promise<LoginResult> {
  const ip = getClientIp(await headers());
  const rawKey = String(formData.get("rawKey") ?? "");

  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return { ok: false, error: "Trop de tentatives. Réessayez plus tard.", lockSeconds: limit.lockSeconds };
  }

  const key = normalizeAccessKey(rawKey);
  if (key.length < 6) {
    registerFailure(ip);
    return { ok: false, error: "Clé d'accès invalide." };
  }

  const candidate = accessKeyToComparisonString(rawKey);
  const teachers = await listTeachers(true).catch(() => []);
  let matched: { id: string; full_name: string } | null = null;

  for (const t of teachers) {
    const teacher = t as { id: string; full_name: string; access_key_hash: string };
    const ok = await verifySecret(candidate, teacher.access_key_hash);
    if (ok) {
      matched = { id: teacher.id, full_name: teacher.full_name };
      break;
    }
  }

  if (!matched) {
    registerFailure(ip);
    await insertAudit({
      actor_type: "teacher",
      actor_id: "cle-inconnue",
      action: "echec_connexion",
      target_table: "teachers",
      detail: { ip },
    }).catch(() => {});
    return { ok: false, error: "Clé d'accès invalide.", remaining: limit.remaining };
  }

  resetRateLimit(ip);

  const token = await signSession({ kind: "teacher", sub: matched.id, name: matched.full_name });
  await setTeacherSessionCookie(token);

  await insertAudit({
    actor_type: "teacher",
    actor_id: matched.id,
    action: "connexion",
    target_table: "teachers",
    target_id: matched.id,
    detail: { ip },
  }).catch(() => {});

  return { ok: true };
}

export async function logoutTeacher() {
  const session = await requireTeacher().catch(() => null);
  await clearTeacherSession();
  if (session) {
    await insertAudit({
      actor_type: "teacher",
      actor_id: session.sub,
      action: "deconnexion",
      target_table: "teachers",
      target_id: session.sub,
    }).catch(() => {});
  }
}