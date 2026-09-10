import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariantClasses = {
  default: "border-transparent bg-brand-gold text-brand-black",
  secondary: "border-transparent bg-cloud text-brand-black",
  destructive: "border-transparent bg-red-600 text-white",
  outline: "border-slate-300 text-brand-black"
} as const;

export function Badge({
  className,
  variant = "default",
  ...props
}: ComponentProps<"span"> & { variant?: keyof typeof badgeVariantClasses }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2",
        badgeVariantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
