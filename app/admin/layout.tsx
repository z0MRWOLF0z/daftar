import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-session";
import { logoutAdmin } from "@/lib/actions/admin-auth";
import { AdminShell } from "@/components/shell/admin-shell";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Administrateur",
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  return (
    <AdminShell
      adminName={session.name}
      roleLabel={ROLE_LABELS[session.role ?? "admin"] ?? "Administrateur"}
      logoutAction={logoutAdmin}
    >
      {children}
    </AdminShell>
  );
}