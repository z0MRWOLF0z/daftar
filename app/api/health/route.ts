import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbOk = await ping();

  return NextResponse.json(
    {
      ok: true,
      db: dbOk ? "ok" : "indisponible",
      time: new Date().toISOString(),
      tz: "Africa/Tunis",
    },
    { status: dbOk ? 200 : 503 },
  );
}

async function ping(): Promise<boolean> {
  try {
    const { getDb } = await import("@/lib/db/client");
    const res = await getDb().from("academic_years").select("id", { count: "exact", head: true });
    return !res.error;
  } catch {
    return false;
  }
}