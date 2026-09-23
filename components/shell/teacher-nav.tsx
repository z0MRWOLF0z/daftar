"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Clock3, LayoutDashboard, History } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
  { href: "/schedule", label: "Emploi du temps", icon: CalendarDays },
  { href: "/history", label: "Historique", icon: History },
];

export function TeacherNav() {
  const pathname = usePathname();
  return (
    <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-lg items-center justify-around rounded-2xl px-1 py-1.5">
      {items.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center gap-0.5 px-3 py-1.5 text-[11px] font-medium transition-colors",
              active ? "text-accent" : "text-muted hover:text-foreground",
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

export function TeacherHeader() {
  return (
    <header className="glass sticky top-0 z-40 flex items-center justify-between rounded-none border-x-0 border-t-0 px-4 py-3">
      <div className="flex items-center gap-2 text-muted">
        <Clock3 className="h-4 w-4" />
        <span className="text-sm">Espace enseignant</span>
      </div>
    </header>
  );
}