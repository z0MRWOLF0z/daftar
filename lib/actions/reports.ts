"use server";

import { requireAdmin } from "@/lib/auth/admin-session";
import { queryReport, summarize, type ReportFilters } from "@/lib/db/reporting";

export async function runReport(filters: ReportFilters) {
  await requireAdmin();
  const rows = await queryReport(filters);
  return { rows, summary: summarize(rows) };
}