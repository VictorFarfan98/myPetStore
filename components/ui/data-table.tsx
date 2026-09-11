import type { DataTableProps } from "./types/DataTableProps";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";

export function DataTable<T extends { id: number | string }>({
  rows,
  columns,
  emptyMessage = "No hay registros."
}: DataTableProps<T>) {
  return (
    <div className="rounded-lg border border-slate-200">
      <Table className="min-w-full divide-y divide-slate-200 text-left">
        <TableHeader className="bg-cloud/70 text-xs uppercase tracking-wide text-slate-600">
          <TableRow>{columns.map((column) => <TableHead className="h-auto px-4 py-3 font-semibold" key={column.key}>{column.header}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => <TableRow className="hover:bg-cloud/30" key={row.id}>{columns.map((column) => <TableCell className="whitespace-nowrap px-4 py-3 text-slate-700" key={column.key}>{column.render(row)}</TableCell>)}</TableRow>)}
          {!rows.length && <TableRow><TableCell className="px-4 py-10 text-center text-slate-500" colSpan={columns.length}>{emptyMessage}</TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>
  );
}
