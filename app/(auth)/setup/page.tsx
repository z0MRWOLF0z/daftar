import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { isSetupNeeded } from "@/lib/actions/setup";
import { SetupForm } from "@/components/auth/setup-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Configuration — Daftar",
};

export default async function SetupPage() {
  if (await isSetupNeeded()) {
    return <SetupForm />;
  }
  redirect("/admin/login");
}