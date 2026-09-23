import type { Metadata } from "next";
import { getClassesAdminPage } from "@/lib/actions/admin-data";
import { ClassesAdmin } from "@/components/admin/classes-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Classes — Hodhour",
};

export default async function ClassesPage() {
  const data = await getClassesAdminPage();
  return <ClassesAdmin data={data} />;
}