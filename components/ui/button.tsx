import { forwardRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariantClasses = {
  default: "bg-brand-black text-brand-white hover:bg-brand-black/90 focus-visible:ring-brand-black",
  secondary: "bg-brand-gold text-brand-black hover:bg-brand-gold/90 focus-visible:ring-brand-black",
  outline: "border border-slate-300 bg-white text-brand-black hover:bg-cloud focus-visible:ring-brand-black",
  ghost: "text-brand-black hover:bg-cloud focus-visible:ring-brand-black",
  destructive: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600",
  link: "text-brand-black underline-offset-4 hover:underline focus-visible:ring-brand-black"
} as const;

const buttonSizeClasses = {
  default: "h-10 px-4 py-2",
  sm: "h-9 rounded-md px-3",
  lg: "h-11 rounded-md px-8",
  icon: "h-10 w-10 touch:min-w-11"
} as const;

export const Button = forwardRef<HTMLButtonElement, ComponentProps<"button"> & {
  variant?: keyof typeof buttonVariantClasses;
  size?: keyof typeof buttonSizeClasses;
}>(function Button({ className, variant = "default", size = "default", ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 inline-flex touch:min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors",
        buttonVariantClasses[variant],
        buttonSizeClasses[size],
        className
      )}
      {...props}
    />
  );
});
