import type { Metadata } from "next";
import { getExceptionsAdminPage } from "@/lib/actions/admin-data";
import { ExceptionsAdmin } from "@/components/admin/exceptions-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exceptions — Hodhour",
};

export default async function ExceptionsPage() {
  const data = await getExceptionsAdminPage();
  return <ExceptionsAdmin data={data} />;
}