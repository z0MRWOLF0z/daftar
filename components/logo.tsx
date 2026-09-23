import { cn } from "@/lib/utils";

export function LogoMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-8 w-8 rounded-xl", md: "h-10 w-10 rounded-xl", lg: "h-14 w-14 rounded-2xl" };
  const fonts = { sm: "text-lg", md: "text-xl", lg: "text-2xl" };
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 font-display font-bold text-white shadow-lg shadow-violet-500/25",
        sizes[size],
      )}
      style={{ textShadow: "0 1px 6px rgba(0,0,0,0.35)" }}
    >
      <span className={fonts[size]}>H</span>
    </div>
  );
}

export function Logo({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div>
        <p className="font-display text-xl font-bold tracking-tight">
          Hodhour
        </p>
        {subtitle && <p className="-mt-0.5 text-[11px] text-muted">{subtitle}</p>}
      </div>
    </div>
  );
}