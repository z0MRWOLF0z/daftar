import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { logoutTeacher } from "@/lib/actions/teacher-auth";
import { TeacherShell } from "@/components/shell/teacher-shell";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const session = await getTeacherSession();
  if (!session) redirect("/login");

  return (
    <TeacherShell teacherName={session.name} logoutAction={logoutTeacher}>
      {children}
    </TeacherShell>
  );
}