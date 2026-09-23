import type { Metadata } from "next";
import { getDashboardView } from "@/lib/actions/teacher";
import { TeacherDashboard } from "@/components/teacher/dashboard-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tableau de bord — Hodhour",
};

export default async function DashboardPage() {
  const view = await getDashboardView();
  return <TeacherDashboard initial={view} />;
}