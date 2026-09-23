import type { Metadata } from "next";
import { getAdminDashboardPage } from "@/lib/actions/admin-data";
import { AdminDashboard } from "@/components/admin/dashboard-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tableau de bord — Daftar",
};

export default async function DashboardPage() {
  const data = await getAdminDashboardPage();
  return <AdminDashboard data={data} />;
}