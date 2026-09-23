import type { Metadata } from "next";
import { getStudentsAdminPage } from "@/lib/actions/admin-data";
import { StudentsAdmin } from "@/components/admin/students-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Élèves — Hodhour",
};

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const { classe } = await searchParams;
  const data = await getStudentsAdminPage(classe);
  return <StudentsAdmin data={data} />;
}