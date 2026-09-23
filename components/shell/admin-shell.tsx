"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserRound,
  CalendarRange,
  AlertTriangle,
  BarChart3,
  Settings,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/enseignants", label: "Enseignants", icon: Users },
  { href: "/admin/classes", label: "Classes", icon: GraduationCap },
  { href: "/admin/eleves", label: "Élèves", icon: UserRound },
  { href: "/admin/emploi-du-temps", label: "Emploi du temps", icon: CalendarRange },
  { href: "/admin/exceptions", label: "Exceptions", icon: AlertTriangle },
  { href: "/admin/rapports", label: "Rapports", icon: BarChart3 },
  { href: "/admin/journal", label: "Journal", icon: ScrollText },
  { href: "/admin/parametres", label: "Paramètres", icon: Settings },
];

export function AdminShell({
  children,
  adminName,
  roleLabel,
  logoutAction,
}: {
  children: React.ReactNode;
  adminName: string;
  roleLabel: string;
  logoutAction: () => Promise<void>;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh md:flex">
      {/* Barre latérale — bureau */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-background/70 p-4 backdrop-blur-xl md:flex">
        <div className="mb-6 flex items-center gap-3 px-1">
          <LogoMark size="sm" />
          <div>
            <p className="font-display text-lg font-bold leading-none">Hodhour</p>
            <p className="mt-1 text-[11px] text-muted">Administration</p>
          </div>
        </div>
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate">{adminName}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-surface text-accent" : "text-muted hover:bg-surface hover:text-foreground",
                )}
              >
                <item.icon className="h-4.5 w-4.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
          <span className="text-[11px] text-muted">{roleLabel}</span>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <LogoutButton action={logoutAction} />
          </div>
        </div>
      </aside>

      {/* En-tête mobile */}
      <div className="md:hidden">
        <header className="sticky top-0 z-40 border-b border-border bg-background/70 px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <LogoMark size="sm" />
              <div>
                <p className="font-display text-base font-bold leading-none">Hodhour</p>
                <p className="mt-1 text-[11px] text-muted">{adminName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <LogoutButton action={logoutAction} />
            </div>
          </div>
        </header>
        <nav className="no-scrollbar sticky top-[57px] z-30 flex gap-1 overflow-x-auto border-b border-border bg-background/70 px-2 py-2 backdrop-blur-xl">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap",
                  active ? "bg-surface text-accent" : "text-muted",
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <main className="flex-1 px-4 pb-10 pt-5 md:ml-60 md:px-8">{children}</main>
    </div>
  );
}