"use client";

import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";
import type { UsuarioRow } from "@/lib/infrastructure/rpc/types/UsuarioRow";
import { assignPaquete } from "../actions";

const dateFormatter = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "America/Guatemala" });

function formatDate(value: string | null | undefined) {
  if (!value) return "No definida";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? "No definida" : dateFormatter.format(date);
}

export function PackageList({ packages, customers, services, users, pending, startTransition, onEdit, onMessage }: { packages: PaqueteRow[]; customers: ClienteRow[]; services: ServicioRow[]; users: UsuarioRow[]; pending: boolean; startTransition: (callback: () => void) => void; onEdit: (pkg: PaqueteRow) => void; onMessage: (message: { text: string; error: boolean } | null) => void }) {
  const router = useRouter();
  const serviceNames = new Map(services.map((service) => [service.id, service.nombre]));
  const userNames = new Map(users.map((user) => [user.id, user.nombre]));
  const availableCustomers = customers.filter((customer) => customer.activo);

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

  return <div className="space-y-4">{packages.map((pkg) => <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-panel" key={pkg.id}><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-xl font-semibold text-ink">{pkg.nombre}</h2><p className="mt-1 text-sm text-slate-500">Válido por {pkg.vigencia_dias} días · creado por {userNames.get(pkg.creado_por_usuario_id) ?? "Usuario"} · {dateFormatter.format(new Date(pkg.creado_en))}</p></div><p className="text-2xl font-semibold text-jade">Q {Number(pkg.precio).toFixed(2)}</p></div><div className="mt-4 flex flex-wrap gap-2">{pkg.servicios.map((item) => <span className="rounded-full bg-cloud px-3 py-1.5 text-sm font-medium text-slate-700" key={item.servicio_id}>{item.cantidad} × {item.servicio_nombre}</span>)}</div><div className="mt-5 border-t border-slate-100 pt-4"><p className="text-sm font-semibold text-ink">Clientes con este paquete <span className="font-normal text-slate-500">({pkg.asignaciones.length})</span></p>{pkg.asignaciones.length > 0 && <div className="mt-2 space-y-1 text-sm text-slate-600">{pkg.asignaciones.slice(0, 5).map((assignment) => <p key={assignment.id}>{assignment.cliente_nombre} · válido hasta {formatDate(assignment.fecha_expiracion)}</p>)}{pkg.asignaciones.length > 5 && <p>…</p>}</div>}<div className="mt-3 flex flex-wrap items-center gap-3"><button className="focus-ring inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={() => onEdit(pkg)} type="button"><Pencil className="h-4 w-4" aria-hidden="true" />Editar</button><form className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row" onSubmit={submitAssign}><input name="paquete_id" type="hidden" value={pkg.id} /><label className="sr-only" htmlFor={`cliente-${pkg.id}`}>Cliente para asignar {pkg.nombre}</label><select className="focus-ring min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5" defaultValue="" id={`cliente-${pkg.id}`} name="cliente_id" required><option value="">Selecciona un cliente</option>{availableCustomers.map((customer) => <option key={customer.id} value={customer.id}>{customer.nombre} · {customer.telefono}</option>)}</select><button className="focus-ring rounded-lg bg-brand-gold px-4 py-2.5 font-semibold text-brand-black disabled:opacity-60" disabled={pending || availableCustomers.length === 0} type="submit">Asignar</button></form></div></div></article>)}{!packages.length && <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">Todavía no hay paquetes creados.</div>}</div>;
}
