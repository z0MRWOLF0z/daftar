import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getTeacherSession } from "@/lib/auth/teacher-session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [teacher, admin] = await Promise.all([
    getTeacherSession().catch(() => null),
    getAdminSession().catch(() => null),
  ]);

  if (teacher) redirect("/dashboard");
  if (admin) redirect("/admin/dashboard");
  redirect("/login");
}