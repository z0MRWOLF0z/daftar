import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionScreen } from "@/lib/actions/session";
import { SessionScreen } from "@/components/session/session-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Séance — Hodhour",
};

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let data;
  try {
    data = await getSessionScreen(id);
  } catch {
    notFound();
  }
  return <SessionScreen data={data} />;
}