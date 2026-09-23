import type { Metadata } from "next";
import { getTimetableAdminPage } from "@/lib/actions/admin-data";
import { TimetableAdmin } from "@/components/admin/timetable-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Emploi du temps — Hodhour",
};

export default async function TimetablePage() {
  const data = await getTimetableAdminPage();
  return <TimetableAdmin data={data} />;
}