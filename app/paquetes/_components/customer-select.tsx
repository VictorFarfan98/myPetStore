"use client";

import { searchClientes } from "@/app/clientes/actions";
import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useState } from "react";

export function CustomerSelect({ customers, id, name }: { customers: ClienteRow[]; id: string; name: string }) {
  const [value, setValue] = useState<number | null>(null);
  const options = customers.filter((customer) => customer.activo).map((customer) => ({ value: customer.id, label: `${customer.nombre} · ${customer.telefono}` }));
  const onSearch = async (query: string) => {
    const result = await searchClientes(query);
    return (result.customers ?? []).map((customer) => ({ value: customer.id, label: `${customer.name} · ${customer.phone}` }));
  };

  return <div className="min-w-0 flex-1"><SearchableSelect options={options} value={value} onChange={setValue} onSearch={onSearch} placeholder="Escribe el nombre del cliente" /><input id={id} name={name} type="hidden" value={value ?? ""} /></div>;
}
