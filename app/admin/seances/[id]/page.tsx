import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionScreen } from "@/lib/actions/session";
import { SessionScreen } from "@/components/session/session-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Séance — Hodhour",
};

export default async function AdminSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let data;
  try {
    data = await getSessionScreen(id);
  } catch {
    notFound();
  }
  return (
    <div className="mx-auto max-w-2xl">
      <SessionScreen data={data} />
    </div>
  );
}