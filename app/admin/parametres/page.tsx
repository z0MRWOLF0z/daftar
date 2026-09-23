import type { Metadata } from "next";
import { getSettingsAdminPage } from "@/lib/actions/admin-data";
import { SettingsAdmin } from "@/components/admin/settings-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Paramètres — Hodhour",
};

export default async function SettingsPage() {
  const data = await getSettingsAdminPage();
  return <SettingsAdmin data={data} />;
}