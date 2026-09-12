import type { SearchableSelectOption } from "./SearchableSelectOption";

export type SearchableSelectProps<T extends string | number> = {
  options: SearchableSelectOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  onSearch?: (query: string) => Promise<SearchableSelectOption<T>[]>;
  placeholder?: string;
  disabled?: boolean;
};
