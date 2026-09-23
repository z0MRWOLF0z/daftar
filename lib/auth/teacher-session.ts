import "server-only";
import { cookies } from "next/headers";
import { TEACHER_COOKIE, verifySession, type SessionPayload } from "./session";

export async function getTeacherSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(TEACHER_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token, "teacher");
}

export async function requireTeacher(): Promise<SessionPayload> {
  const session = await getTeacherSession();
  if (!session) throw new Error("SESSION_REQUIRED");
  return session;
}