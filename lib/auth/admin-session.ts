import "server-only";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifySession, type SessionPayload } from "./session";

export async function getAdminSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const session = await verifySession(token, "admin");
  return session;
}

export async function requireAdmin(minRole: "admin" | "super_admin" = "admin"): Promise<SessionPayload> {
  const session = await getAdminSession();
  if (!session) throw new Error("SESSION_REQUIRED");
  if (minRole === "super_admin" && session.role !== "super_admin") {
    throw new Error("FORBIDDEN");
  }
  return session;
}