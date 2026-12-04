import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Command({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex h-full w-full flex-col overflow-hidden rounded-md bg-white text-brand-black", className)} {...props} />;
}

export function CommandInput({ className, ...props }: ComponentProps<"input">) {
  return <input autoComplete="off" className={cn("flex h-10 w-full border-b border-slate-200 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-slate-500 touch:min-h-11 touch:text-base", className)} {...props} />;
}

export function CommandList({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("max-h-60 overflow-y-auto overflow-x-hidden py-1", className)} role="listbox" {...props} />;
}

export function CommandEmpty({ children = "No hay resultados.", className, ...props }: ComponentProps<"div"> & { children?: ReactNode }) {
  return <div className={cn("py-6 text-center text-sm text-slate-500", className)} {...props}>{children}</div>;
}

export function CommandGroup({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("overflow-hidden p-1 text-brand-black", className)} {...props} />;
}

export function CommandItem({ className, onSelect, ...props }: ComponentProps<"div"> & { onSelect?: () => void }) {
  return (
    <div
      className={cn("relative flex cursor-default select-none items-center rounded-sm px-2 py-2 text-sm outline-none hover:bg-cloud focus:bg-cloud touch:min-h-11", className)}
      onClick={onSelect}
      onMouseDown={(event) => event.preventDefault()}
      role="option"
      aria-selected={false}
      tabIndex={-1}
      {...props}
    />
  );
}
