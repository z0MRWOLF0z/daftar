import type { Metadata } from "next";
import { getReportsAdminPage } from "@/lib/actions/admin-data";
import { ReportsAdmin } from "@/components/admin/reports-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rapports — Hodhour",
};

export default async function ReportsPage() {
  const data = await getReportsAdminPage();
  return <ReportsAdmin data={data} />;
}