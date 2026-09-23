import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const base =
  "focus-ring w-full rounded-xl glass-strong px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 disabled:opacity-50";

export const GlassInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function GlassInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(base, "h-11", className)} {...props} />;
  },
);

export const GlassTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function GlassTextarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(base, "min-h-24 py-3", className)} {...props} />;
  },
);

export const GlassSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function GlassSelect({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cn(base, "h-11 appearance-none pr-9 cursor-pointer", className)} {...props}>
        {children}
      </select>
    );
  },
);

export function Field({
  label,
  hint,
  htmlFor,
  error,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted/80">{hint}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}