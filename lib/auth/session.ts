import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { endOfSchoolDay } from "@/lib/time";

const ISSUER = "hodhour";

export type SessionKind = "teacher" | "admin";

export interface SessionPayload {
  kind: SessionKind;
  sub: string;
  name: string;
  role?: "super_admin" | "admin";
}

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET n'est pas défini.");
  }
  return new TextEncoder().encode(secret);
}

export const TEACHER_COOKIE = "hodhour_t";
export const ADMIN_COOKIE = "hodhour_a";

export async function signSession(payload: SessionPayload): Promise<string> {
  const exp = endOfSchoolDay();
  const now = Date.now();
  return new SignJWT({ name: payload.name, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setIssuedAt(Math.floor(now / 1000))
    .setSubject(payload.sub)
    .setAudience(payload.kind)
    .setExpirationTime(Math.floor(exp.getTime() / 1000))
    .sign(getSecret());
}

export async function verifySession(token: string, expectedKind: SessionKind): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: ISSUER,
      audience: expectedKind,
    });
    if (!payload.sub) return null;
    if (!payload.name) return null;
    return {
      kind: expectedKind,
      sub: payload.sub,
      name: String(payload.name),
      role: payload.role as SessionPayload["role"],
    };
  } catch {
    return null;
  }
}

export function cookieOptions(maxAgeSeconds: number) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function setTeacherSessionCookie(token: string) {
  const maxAge = Math.max(60, Math.floor((endOfSchoolDay().getTime() - Date.now()) / 1000));
  const store = await cookies();
  store.set(TEACHER_COOKIE, token, cookieOptions(maxAge));
}

export async function setAdminSessionCookie(token: string) {
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, cookieOptions(12 * 60 * 60));
}

export async function clearTeacherSession() {
  const store = await cookies();
  store.delete(TEACHER_COOKIE);
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}