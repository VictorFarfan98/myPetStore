"use client";

import { useId, useState } from "react";
import type { SearchableSelectProps } from "./types/SearchableSelectProps";

export function SearchableSelect<T extends string | number>({
  options,
  value,
  onChange,
  placeholder = "Buscar..."
}: SearchableSelectProps<T>) {
  const listId = useId();
  const selected = options.find((option) => option.value === value);
  const [query, setQuery] = useState(selected?.label ?? "");

  return (
    <>
      <input
        className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
        list={listId}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          const nextQuery = event.target.value;
          setQuery(nextQuery);
          onChange(options.find((option) => option.label === nextQuery)?.value ?? null);
        }}
      />
      <datalist id={listId}>
        {options.map((option) => <option key={String(option.value)} value={option.label} />)}
      </datalist>
    </>
  );
}
