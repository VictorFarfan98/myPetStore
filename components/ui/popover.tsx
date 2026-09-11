"use client";

import { cloneElement, createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const PopoverContext = createContext<{ open: boolean; onOpenChange: (open: boolean) => void } | null>(null);

function usePopover() {
  const context = useContext(PopoverContext);
  if (!context) throw new Error("Popover components must be used inside Popover.");
  return context;
}

export function Popover({ open, onOpenChange, children }: { open?: boolean; onOpenChange?: (open: boolean) => void; children: ReactNode }) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const isOpen = open ?? uncontrolledOpen;
  const setOpen = (nextOpen: boolean) => {
    setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  useEffect(() => {
    if (!isOpen) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setUncontrolledOpen(false);
        onOpenChange?.(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [isOpen, onOpenChange]);

  return (
    <PopoverContext.Provider value={{ open: isOpen, onOpenChange: setOpen }}>
      <div ref={rootRef} className="relative w-full">
        {children}
      </div>
    </PopoverContext.Provider>
  );
}

export function PopoverTrigger({ asChild, children, ...props }: { asChild?: boolean; children: ReactElement } & ComponentProps<"button">) {
  const { open, onOpenChange } = usePopover();
  const triggerProps = {
    ...props,
    "aria-expanded": open,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      props.onClick?.(event);
      if (!event.defaultPrevented) onOpenChange(!open);
    }
  };

  return asChild ? cloneElement(children, triggerProps) : <button {...triggerProps}>{children}</button>;
}

export function PopoverContent({ className, children, ...props }: ComponentProps<"div">) {
  const { open, onOpenChange } = usePopover();
  if (!open) return null;
  return (
    <div
      className={cn("absolute left-0 top-full z-50 mt-2 w-full rounded-md border border-slate-200 bg-white p-1 text-brand-black shadow-panel outline-none", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onOpenChange(false);
        }
      }}
      {...props}
    >
      {children}
    </div>
  );
}
