import { cn } from "@/lib/utils";

export function LogoMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-8 w-8 rounded-lg", md: "h-10 w-10 rounded-lg", lg: "h-14 w-14 rounded-xl" };
  const fonts = { sm: "text-lg", md: "text-xl", lg: "text-2xl" };
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-accent font-display font-bold text-white shadow-sm",
        sizes[size],
      )}
    >
      <span className={fonts[size]}>D</span>
    </div>
  );
}

export function Logo({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div>
        <p className="font-display text-xl font-bold tracking-tight">
          Daftar
        </p>
        {subtitle && <p className="-mt-0.5 text-[11px] text-muted">{subtitle}</p>}
      </div>
    </div>
  );
}