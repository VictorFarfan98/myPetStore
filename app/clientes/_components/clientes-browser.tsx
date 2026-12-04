"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Wrench } from "lucide-react";
import type { ClientesData, Customer } from "@/lib/domain/types";
import type { ClienteFidelidadReconciliacionRow } from "@/lib/infrastructure/rpc/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { reconcileClientesFidelidad, updateClienteFidelidad, deleteCliente } from "../actions";
import { ClienteForm } from "./cliente-form";

export function ClientesBrowser({ data, page, initialQuery, canManageFidelity }: { data: ClientesData; page: number; initialQuery: string; canManageFidelity: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editVersion, setEditVersion] = useState(0);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [fidelityMismatches, setFidelityMismatches] = useState<ClienteFidelidadReconciliacionRow[] | null>(null);
  const [fidelityMessage, setFidelityMessage] = useState<string | null>(null);
  const [adjustingFidelity, setAdjustingFidelity] = useState<{ customerId: number; serviceId: number } | null>(null);
  const router = useRouter();
  const normalizedQuery = query.trim().toLowerCase();

  useEffect(() => {
    if (query === initialQuery) return;
    const timeout = window.setTimeout(() => router.replace(`/clientes?page=1${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`), 300);
    return () => window.clearTimeout(timeout);
  }, [initialQuery, query, router]);

  const rows = data.customers
    .map((customer) => ({ customer, pets: data.pets.filter((pet) => pet.customerId === customer.id) }))
    .filter(({ customer, pets }) => !normalizedQuery || [customer.name, customer.phone, customer.email, customer.notes, ...pets.flatMap((pet) => [pet.name, pet.breed])].some((value) => value.toLowerCase().includes(normalizedQuery)));

  function remove(id: number) {
    if (!window.confirm("¿Deseas desactivar este cliente?")) return;
    const formData = new FormData();
    formData.set("id", String(id));
    startTransition(async () => {
      const result = await deleteCliente(formData);
      setMessage({ text: result.error ?? "Cliente desactivado.", error: Boolean(result.error) });
      if (!result.error) router.refresh();
    });
  }

  function reconcileFidelity() {
    setFidelityMessage(null);
    startTransition(async () => {
      const result = await reconcileClientesFidelidad();
      setFidelityMismatches(result.mismatches ?? null);
      setFidelityMessage(result.error ?? null);
    });
  }

  function submitFidelityAdjustment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await updateClienteFidelidad(formData);
      setFidelityMessage(result.error ?? (result.ok ? "Fidelidad actualizada." : null));
      if (result.ok) {
        setAdjustingFidelity(null);
        router.refresh();
      }
    });
  }

  const totalPages = Math.ceil(data.total / data.pageSize);

  return (
    <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ink">Directorio de clientes</h2>
            <p className="mt-1 text-sm text-slate-500">{rows.length} cliente{rows.length === 1 ? "" : "s"} encontrado{rows.length === 1 ? "" : "s"}.</p>
          </div>
          <Label className="flex w-full max-w-md items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <Input aria-label="Buscar en esta página" className="h-auto min-w-0 border-0 bg-transparent px-0 py-0 text-sm shadow-none focus-visible:ring-0" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en esta página" />
          </Label>
        </div>

        {canManageFidelity && <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-semibold text-amber-950">Revisión de fidelidad</h3>
              <p className="mt-1 text-sm text-amber-900">Compara el progreso guardado con los servicios completados. Esta revisión no modifica datos.</p>
            </div>
            <Button className="shrink-0 border-amber-300 text-amber-950 hover:bg-white/80" disabled={isPending} onClick={reconcileFidelity} size="sm" type="button" variant="outline">
              <Wrench className="h-4 w-4" aria-hidden="true" />
              {isPending ? "Revisando..." : "Revisar ahora"}
            </Button>
          </div>
          {fidelityMessage && <p className="mt-3 text-sm text-red-800" role="alert">{fidelityMessage}</p>}
          {fidelityMismatches && <div className="mt-4">
            {fidelityMismatches.length ? <div className="overflow-x-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader><TableRow><TableHead>Cliente</TableHead><TableHead>Servicio</TableHead><TableHead>Actual</TableHead><TableHead>Esperado</TableHead><TableHead>Servicios</TableHead></TableRow></TableHeader>
                <TableBody>{fidelityMismatches.map((mismatch) => <TableRow key={`${mismatch.cliente_id}-${mismatch.servicio_id}`}>
                  <TableCell>{mismatch.cliente_nombre}</TableCell>
                  <TableCell>{mismatch.servicio_nombre}</TableCell>
                  <TableCell>{mismatch.actual}/{mismatch.requeridos}</TableCell>
                  <TableCell>{mismatch.esperado}/{mismatch.requeridos}</TableCell>
                  <TableCell>{mismatch.servicios_completados}</TableCell>
                </TableRow>)}</TableBody>
              </Table>
            </div> : <p className="rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-900">No se encontraron diferencias.</p>}
          </div>}
        </div>}

        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader><TableRow><TableHead>Cliente</TableHead><TableHead>Contacto</TableHead><TableHead>Correo electrónico</TableHead><TableHead>Mascotas</TableHead><TableHead>Fidelidad</TableHead><TableHead>Acciones</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(({ customer, pets }) => <TableRow key={customer.id}>
                <TableCell><span className="font-semibold text-ink">{customer.name}</span></TableCell>
                <TableCell><span className="inline-flex items-center gap-1">{customer.phone}{customer.smsOptIn && <Badge className="px-1.5 py-0.5 text-[10px]" variant="secondary">SMS</Badge>}</span></TableCell>
                <TableCell>{customer.email || "—"}</TableCell>
                <TableCell>{pets.map((pet) => pet.name).join(", ") || "—"}</TableCell>
                <TableCell>
                  <div className="w-48 space-y-3">
                    {customer.loyaltyProgress?.length ? customer.loyaltyProgress.map((progress) => {
                      const percentage = Math.round(progress.completed / progress.required * 100);
                      return <div key={progress.serviceId} aria-label={`${progress.serviceName}: ${progress.completed} de ${progress.required} servicios completados`}>
                        <div className="mb-1 flex justify-between gap-2 text-xs"><span className="truncate font-medium" title={progress.serviceName}>{progress.serviceName}</span><span>{progress.completed}/{progress.required}</span></div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-jade" style={{ width: `${percentage}%` }} /></div>
                        {canManageFidelity && <Button className="mt-1 h-auto px-0 py-0 text-xs text-amber-700 hover:underline" onClick={() => setAdjustingFidelity({ customerId: customer.id, serviceId: progress.serviceId })} size="sm" type="button" variant="link">Ajustar</Button>}
                      </div>;
                    }) : <span>—</span>}
                  </div>
                </TableCell>
                <TableCell>
                  {adjustingFidelity?.customerId === customer.id && customer.loyaltyProgress?.find((progress) => progress.serviceId === adjustingFidelity.serviceId) ? (() => {
                    const selectedProgress = customer.loyaltyProgress.find((progress) => progress.serviceId === adjustingFidelity.serviceId)!;
                    return <form className="grid min-w-48 gap-2" onSubmit={submitFidelityAdjustment}>
                      <input name="cliente_id" type="hidden" value={customer.id} />
                      <input name="servicio_id" type="hidden" value={selectedProgress.serviceId} />
                      <p className="text-xs font-semibold text-slate-600">{selectedProgress.serviceName}</p>
                      <Label className="text-xs text-slate-600">Servicios<Input className="mt-1 h-8 rounded px-2 py-1 text-xs" defaultValue={selectedProgress.completed} min="0" name="completados" required type="number" /></Label>
                      <Label className="text-xs text-slate-600">Motivo<Input className="mt-1 h-8 rounded px-2 py-1 text-xs" name="motivo" placeholder="Depuración" required /></Label>
                      <div className="flex gap-2"><Button className="h-auto px-0 py-0 text-jade" disabled={isPending} size="sm" type="submit" variant="link">Guardar</Button><Button className="h-auto px-0 py-0 text-slate-500" onClick={() => setAdjustingFidelity(null)} size="sm" type="button" variant="link">Cancelar</Button></div>
                    </form>;
                  })() : <div className="flex gap-3">
                    <Button className="h-auto px-0 py-0 text-jade" onClick={() => { setEditingCustomer(customer); setEditVersion((version) => version + 1); setMessage(null); }} size="sm" type="button" variant="link">Editar</Button>
                    <Button className="h-auto px-0 py-0 text-red-700" onClick={() => remove(customer.id)} size="sm" type="button" variant="link">Eliminar</Button>
                  </div>}
                </TableCell>
              </TableRow>)}
              {!rows.length && <TableRow><TableCell className="py-10 text-center" colSpan={6}>No hay registros.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && <div className="mt-5 flex items-center justify-between">
          <Button className="text-slate-700 disabled:opacity-40" disabled={page <= 1} onClick={() => router.push(`/clientes?page=${page - 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)} size="sm" type="button" variant="outline">Anterior</Button>
          <span className="text-sm text-slate-500">Página {page} de {totalPages}</span>
          <Button className="text-slate-700 disabled:opacity-40" disabled={page >= totalPages} onClick={() => router.push(`/clientes?page=${page + 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)} size="sm" type="button" variant="outline">Siguiente</Button>
        </div>}
      </Card>
      <ClienteForm key={`${editingCustomer?.id ?? "new"}-${editVersion}`} customer={editingCustomer} message={message} isPending={isPending} startTransition={startTransition} onMessage={setMessage} onCancelEdit={() => setEditingCustomer(null)} />
    </section>
  );
}
