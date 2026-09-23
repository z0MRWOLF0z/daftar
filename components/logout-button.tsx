"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";

export function LogoutButton({ action }: { action: () => Promise<void> }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function handleLogout() {
    start(async () => {
      try {
        await action();
      } catch {
        // même si le nettoyage de trace échoue, on déconnecte
      }
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <GlassButton
      variant="ghost"
      size="icon"
      onClick={handleLogout}
      loading={pending}
      aria-label="Se déconnecter"
      className="text-muted hover:text-danger"
    >
      <LogOut className="h-5 w-5" />
    </GlassButton>
  );
}