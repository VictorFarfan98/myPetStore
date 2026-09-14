"use client";

import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";
import type { UsuarioRow } from "@/lib/infrastructure/rpc/types/UsuarioRow";
import { assignPaquete } from "../actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomerSelect } from "./customer-select";

const dateFormatter = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "America/Guatemala" });

function formatDate(value: string | null | undefined) {
  if (!value) return "No definida";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? "No definida" : dateFormatter.format(date);
}

export function PackageList({ packages, customers, services, users, page, pageSize, total, pending, startTransition, onEdit, onMessage }: { packages: PaqueteRow[]; customers: ClienteRow[]; services: ServicioRow[]; users: UsuarioRow[]; page: number; pageSize: number; total: number; pending: boolean; startTransition: (callback: () => void) => void; onEdit: (pkg: PaqueteRow) => void; onMessage: (message: { text: string; error: boolean } | null) => void }) {
  const router = useRouter();
  const serviceNames = new Map(services.map((service) => [service.id, service.nombre]));
  const userNames = new Map(users.map((user) => [user.id, user.nombre]));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function submitAssign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onMessage(null);
    const assignmentForm = event.currentTarget;
    startTransition(async () => {
      const result = await assignPaquete(new FormData(assignmentForm));
      if (result.error) return onMessage({ text: result.error, error: true });
      assignmentForm.reset();
      onMessage({ text: `Paquete asignado. Se generaron ${result.coupons ?? 0} cupones de servicio.`, error: false });
      router.refresh();
    });
  }

  return <div className="space-y-4">{packages.map((pkg) => <Card className="p-5" key={pkg.id}><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-xl font-semibold text-ink">{pkg.nombre}</h2><p className="mt-1 text-sm text-slate-500">Válido por {pkg.vigencia_dias} días · creado por {userNames.get(pkg.creado_por_usuario_id) ?? "Usuario"} · {dateFormatter.format(new Date(pkg.creado_en))}</p></div><p className="text-2xl font-semibold text-jade">Q {Number(pkg.precio).toFixed(2)}</p></div><div className="mt-4 flex flex-wrap gap-2">{pkg.servicios.map((item) => <Badge className="bg-cloud text-slate-700" key={item.servicio_id} variant="secondary">{item.cantidad} × {item.servicio_nombre}</Badge>)}</div><div className="mt-5 border-t border-slate-100 pt-4"><p className="text-sm font-semibold text-ink">Clientes con este paquete <span className="font-normal text-slate-500">({pkg.asignaciones_total})</span></p>{pkg.asignaciones.length > 0 && <div className="mt-2 space-y-1 text-sm text-slate-600">{pkg.asignaciones.map((assignment) => <p key={assignment.id}>{assignment.cliente_nombre} · válido hasta {formatDate(assignment.fecha_expiracion)}</p>)}{pkg.asignaciones_total > pkg.asignaciones.length && <p>…</p>}</div>}<div className="mt-3 flex flex-wrap items-center gap-3"><Button className="gap-1" onClick={() => onEdit(pkg)} size="sm" type="button" variant="outline"><Pencil className="h-4 w-4" aria-hidden="true" />Editar</Button><form className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row" onSubmit={submitAssign}><input name="paquete_id" type="hidden" value={pkg.id} /><label className="sr-only" htmlFor={`cliente-${pkg.id}`}>Cliente para asignar {pkg.nombre}</label><CustomerSelect customers={customers} id={`cliente-${pkg.id}`} name="cliente_id" /><Button className="bg-brand-gold text-brand-black hover:bg-brand-gold/90" disabled={pending} type="submit">Asignar</Button></form></div></div></Card>)}{!packages.length && <Card className="border-dashed p-10 text-center text-slate-500">Todavía no hay paquetes creados.</Card>}{totalPages > 1 && <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"><Button disabled={page <= 1} onClick={() => router.push(`/paquetes?page=${page - 1}`)} type="button" variant="outline">Anterior</Button><span className="text-slate-600">Página {page} de {totalPages}</span><Button disabled={page >= totalPages} onClick={() => router.push(`/paquetes?page=${page + 1}`)} type="button" variant="outline">Siguiente</Button></div>}</div>;
}
