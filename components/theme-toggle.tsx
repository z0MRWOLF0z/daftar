"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { GlassButton } from "@/components/glass/glass-button";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <GlassButton
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
    >
      {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </GlassButton>
  );
}