"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useId, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./command";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import type { SearchableSelectProps } from "./types/SearchableSelectProps";

export function SearchableSelect<T extends string | number>({
  options,
  value,
  onChange,
  onSearch,
  placeholder = "Buscar...",
  disabled = false
}: SearchableSelectProps<T>) {
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef(0);
  const [remoteOptions, setRemoteOptions] = useState(options);
  const [searching, startSearch] = useTransition();
  const selected = options.find((option) => option.value === value);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const visibleOptions = onSearch ? remoteOptions : options;
  const selectedOption = visibleOptions.find((option) => option.value === value) ?? selected;
  const filteredOptions = visibleOptions.filter((option) => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) setQuery("");
    setActiveIndex(0);
    if (!nextOpen) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function selectOption(option: (typeof options)[number]) {
    onChange(option.value);
    changeOpen(false);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, filteredOptions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(filteredOptions.length - 1, 0));
    } else if (event.key === "Enter" && filteredOptions[activeIndex]) {
      event.preventDefault();
      selectOption(filteredOptions[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      changeOpen(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={triggerRef}
          aria-controls={listId}
          aria-haspopup="listbox"
          className="mt-1 w-full justify-between font-normal"
          disabled={disabled}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              changeOpen(true);
            }
          }}
          role="combobox"
          type="button"
          variant="outline"
        >
          <span className={cn("truncate", !selectedOption && "text-slate-500")}>{selectedOption?.label ?? placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-1">
        <Command>
          <CommandInput
            aria-activedescendant={filteredOptions.length ? `${listId}-option-${activeIndex}` : undefined}
            aria-controls={listId}
            aria-label={placeholder}
            autoFocus
            onChange={(event) => {
              const nextQuery = event.target.value;
              setQuery(nextQuery);
              setActiveIndex(0);
              if (onSearch && nextQuery.trim().length >= 2) {
                const request = ++requestRef.current;
                startSearch(async () => {
                  const nextOptions = await onSearch(nextQuery.trim());
                  if (request === requestRef.current) setRemoteOptions(nextOptions);
                });
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={searching ? "Buscando..." : placeholder}
            role="searchbox"
            value={query}
          />
          <CommandList id={listId}>
            {!filteredOptions.length && <CommandEmpty>No hay opciones.</CommandEmpty>}
            {!!filteredOptions.length && (
              <CommandGroup>
                {filteredOptions.map((option, index) => (
                  <CommandItem
                    aria-selected={option.value === value}
                    className={cn(index === activeIndex && "bg-cloud")}
                    id={`${listId}-option-${index}`}
                    key={String(option.value)}
                    onMouseEnter={() => setActiveIndex(index)}
                    onSelect={() => selectOption(option)}
                  >
                    <Check className={cn("mr-2 h-4 w-4", option.value === value ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
