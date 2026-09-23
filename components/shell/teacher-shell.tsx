"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, History } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/logout-button";

const items = [
  { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
  { href: "/schedule", label: "Emploi du temps", icon: CalendarDays },
  { href: "/history", label: "Historique", icon: History },
];

export function TeacherShell({ children, teacherName, logoutAction }: { children: React.ReactNode; teacherName: string; logoutAction: () => Promise<void> }) {
  const pathname = usePathname();
  const hideNav = pathname.startsWith("/session/");
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-border bg-background/70 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoMark size="sm" />
            <div>
              <p className="font-display text-base font-bold leading-none">Hodhour</p>
              <p className="mt-1 max-w-36 truncate text-xs text-muted">{teacherName}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <LogoutButton action={logoutAction} />
          </div>
        </div>
      </header>

      <main className={cn("mx-auto max-w-2xl px-4", hideNav ? "pt-5" : "pb-28 pt-5")}>
        {children}
      </main>

      {!hideNav && <TeacherNav pathname={pathname} />}
    </div>
  );
}

export function TeacherNav({ pathname }: { pathname: string }) {
  return (
    <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-lg items-center justify-around rounded-2xl px-1 py-1.5 safe-bottom">
      {items.map((item) => {
        const active =
          item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition-colors",
              active ? "bg-surface text-accent" : "text-muted hover:text-foreground",
            )}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}