import type { Metadata } from "next";
import { TeacherLoginForm } from "@/components/auth/teacher-login-form";

export const metadata: Metadata = {
  title: "Connexion enseignant — Hodhour",
};

export default function LoginPage() {
  return <TeacherLoginForm />;
}