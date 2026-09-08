import type { DataTableColumn } from "./DataTableColumn";

export type DataTableProps<T extends { id: number | string }> = {
  rows: T[];
  columns: DataTableColumn<T>[];
  emptyMessage?: string;
};
