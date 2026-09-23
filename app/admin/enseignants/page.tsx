import type { Metadata } from "next";
import { getTeachersAdminPage } from "@/lib/actions/admin-data";
import { TeachersAdmin } from "@/components/admin/teachers-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Enseignants — Hodhour",
};

export default async function TeachersPage() {
  const data = await getTeachersAdminPage();
  return <TeachersAdmin data={data} />;
}