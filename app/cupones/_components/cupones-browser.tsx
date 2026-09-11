"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import type { CuponRow } from "@/lib/infrastructure/rpc/types/CuponRow";
import { createCupon, deleteCupon, updateCupon } from "../actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { CuponesBrowserFormState } from "./types/CuponesBrowserFormState";
import type { CuponesBrowserProps } from "./types/CuponesBrowserProps";

const emptyForm: CuponesBrowserFormState = { id: "", nombre: "", cliente_id: "", servicio_id: "", tipo_descuento: "porcentaje", valor: "", fecha_expiracion: "", uso_unico: true, activo: true, origen: "manual" };

export function CuponesBrowser({ coupons, customers, services, users, page, pageSize, total, initialCustomerId }: CuponesBrowserProps) {
  const [filteredPage, setFilteredPage] = useState(1);
  const [form, setForm] = useState<CuponesBrowserFormState>(emptyForm);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [navigating, startNavigation] = useTransition();
  const router = useRouter();
  const loading = pending || navigating;
  const editing = Boolean(form.id);
  const automatic = form.origen === "automatico";
  const customerNames = new Map(customers.map((customer) => [customer.id, customer.nombre]));
  const serviceNames = new Map(services.map((service) => [service.id, service.nombre]));
  const userNames = new Map(users.map((user) => [user.id, user.nombre]));
  const filteredRows = initialCustomerId === null ? coupons : coupons.filter((coupon) => coupon.cliente_id === initialCustomerId || coupon.cliente_id === null);
  const totalPages = Math.max(1, Math.ceil((initialCustomerId === null ? total : filteredRows.length) / pageSize));
  const rows = initialCustomerId === null ? filteredRows : filteredRows.slice((filteredPage - 1) * pageSize, filteredPage * pageSize);

  function changeCustomer(customerId: number | null) {
    if (customerId === null) return;
    startNavigation(() => router.push(`/cupones?cliente_id=${customerId}`));
  }

  function navigate(path: string) {
    startNavigation(() => router.push(path));
  }

  function reset() {
    setForm(emptyForm);
  }

  function edit(coupon: CuponRow) {
    setForm({ id: coupon.id, nombre: coupon.nombre, cliente_id: String(coupon.cliente_id ?? ""), servicio_id: String(coupon.servicio_id ?? ""), tipo_descuento: coupon.tipo_descuento, valor: coupon.valor, fecha_expiracion: coupon.fecha_expiracion ? String(coupon.fecha_expiracion).slice(0, 10) : "", uso_unico: coupon.uso_unico, activo: coupon.activo, origen: coupon.origen });
    setMessage(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = editing ? await updateCupon(data) : await createCupon(data);
      if (result.error) return setMessage({ text: result.error, error: true });
      setMessage({ text: editing ? "Cupón actualizado." : "Cupón creado.", error: false });
      reset();
      router.refresh();
    });
  }

  function remove(id: string) {
    if (!window.confirm("¿Deseas desactivar este cupón?")) return;
    const data = new FormData();
    data.set("id", id);
    startTransition(async () => {
      const result = await deleteCupon(data);
      setMessage({ text: result.error ?? "Cupón desactivado.", error: Boolean(result.error) });
      if (!result.error) router.refresh();
    });
  }

  return <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="p-5">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-xl font-semibold text-ink">Cupones creados</h2><p className="mt-1 text-sm text-slate-500">{initialCustomerId === null ? total : filteredRows.length} cupón{(initialCustomerId === null ? total : filteredRows.length) === 1 ? "" : "es"} visible{(initialCustomerId === null ? total : filteredRows.length) === 1 ? "" : "s"}.</p></div><Label className="text-sm">Filtrar por cliente<SearchableSelect options={customers.map((customer) => ({ value: customer.id, label: customer.nombre }))} value={initialCustomerId} onChange={changeCustomer} placeholder="Escribe el nombre del cliente" />{initialCustomerId !== null && <Button className="mt-1 h-auto justify-start p-0 text-left text-xs font-semibold text-slate-500" type="button" variant="link" onClick={() => navigate("/cupones?page=1")}>Mostrar todos los clientes</Button>}</Label></div>
      <div className="relative" aria-busy={loading}>
      <DataTable rows={rows} columns={[
        { key: "nombre", header: "Cupón", render: (row) => <div><p className="font-semibold text-ink">{row.nombre}</p><p className="text-xs text-slate-500">{row.origen === "automatico" ? "Automático" : row.origen === "paquete" ? "Paquete" : "Manual"} · {row.uso_unico ? "Uso único" : "Reutilizable"}</p></div> },
        { key: "cliente", header: "Cliente", render: (row) => row.cliente_id ? customerNames.get(row.cliente_id) ?? "Cliente desconocido" : "Todos" },
        { key: "servicio", header: "Servicio", render: (row) => row.servicio_id ? serviceNames.get(row.servicio_id) ?? "Servicio desconocido" : "Todos" },
        { key: "descuento", header: "Descuento", render: (row) => row.tipo_descuento === "porcentaje" ? `${Number(row.valor)}%` : `Q ${Number(row.valor).toFixed(2)}` },
        { key: "vigencia", header: "Vigencia", render: (row) => row.fecha_expiracion ? new Date(`${String(row.fecha_expiracion).slice(0, 10)}T12:00:00`).toLocaleDateString("es-GT") : "Indefinida" },
        { key: "creador", header: "Creado por", render: (row) => row.creado_por_usuario_id ? userNames.get(row.creado_por_usuario_id) ?? "Usuario" : "Sistema" },
        { key: "estado", header: "Estado", render: (row) => <Badge variant="outline" className={row.activo ? "border-transparent bg-emerald-100 text-emerald-800" : "border-transparent bg-red-100 text-red-800"}>{row.activo ? "Activo" : row.canjeado_en ? "Canjeado" : "Inactivo"}</Badge> },
        { key: "acciones", header: "Acciones", render: (row) => row.canjeado_en || row.origen === "paquete" ? "—" : <div className="flex gap-3"><Button className="h-auto p-0 font-semibold text-jade" onClick={() => edit(row)} size="sm" type="button" variant="link">Editar</Button>{row.activo && <Button className="h-auto p-0 font-semibold text-red-700" onClick={() => remove(row.id)} size="sm" type="button" variant="link">Desactivar</Button>}</div> }
      ]} />
      {loading && <div className="absolute inset-0 flex items-center justify-center bg-white/70" role="status"><span className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm"><LoaderCircle className="h-5 w-5 animate-spin text-jade" aria-hidden="true" />Cargando cupones...</span></div>}
      </div>
      {totalPages > 1 && <div className="mt-5 flex items-center justify-between"><Button disabled={loading || (initialCustomerId === null ? page : filteredPage) <= 1} onClick={() => initialCustomerId === null ? navigate(`/cupones?page=${page - 1}`) : setFilteredPage(filteredPage - 1)} size="sm" type="button" variant="outline">Anterior</Button><span className="text-sm text-slate-500">Página {initialCustomerId === null ? page : filteredPage} de {totalPages}</span><Button disabled={loading || (initialCustomerId === null ? page : filteredPage) >= totalPages} onClick={() => initialCustomerId === null ? navigate(`/cupones?page=${page + 1}`) : setFilteredPage(filteredPage + 1)} size="sm" type="button" variant="outline">Siguiente</Button></div>}
    </Card>
    <Card className="h-fit p-5"><form onSubmit={submit}>
      <h2 className="text-xl font-semibold text-ink">{editing ? "Editar cupón" : "Nuevo cupón"}</h2>
      {automatic && <p className="mt-2 text-sm text-slate-500">Las reglas de una recompensa automática no se pueden cambiar; únicamente puede desactivarse.</p>}
      <div className="mt-5 space-y-4">
        <input name="id" type="hidden" value={form.id} />
        <Label className="block">Nombre<Input className="mt-1 font-normal disabled:bg-slate-100" disabled={automatic} name="nombre" onChange={(event) => setForm({ ...form, nombre: event.target.value })} required value={form.nombre} /></Label>
        <label className="block text-sm font-medium text-ink">Cliente<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal disabled:bg-slate-100" disabled={automatic} name="cliente_id" onChange={(event) => setForm({ ...form, cliente_id: event.target.value })} value={form.cliente_id}><option value="">Todos los clientes</option>{customers.filter((customer) => customer.activo || customer.id === Number(form.cliente_id)).map((customer) => <option key={customer.id} value={customer.id}>{customer.nombre}</option>)}</select></label>
        <label className="block text-sm font-medium text-ink">Servicio<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal disabled:bg-slate-100" disabled={automatic} name="servicio_id" onChange={(event) => setForm({ ...form, servicio_id: event.target.value })} value={form.servicio_id}><option value="">Todos los servicios</option>{services.filter((service) => service.activo || service.id === Number(form.servicio_id)).map((service) => <option key={service.id} value={service.id}>{service.nombre}</option>)}</select></label>
        <label className="block text-sm font-medium text-ink">Tipo de descuento<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal disabled:bg-slate-100" disabled={automatic} name="tipo_descuento" onChange={(event) => setForm({ ...form, tipo_descuento: event.target.value })} value={form.tipo_descuento}><option value="porcentaje">Porcentaje</option><option value="monto_fijo">Monto fijo</option></select></label>
        <Label className="block">Valor<Input className="mt-1 font-normal disabled:bg-slate-100" disabled={automatic} max={form.tipo_descuento === "porcentaje" ? 100 : undefined} min="0.01" name="valor" onChange={(event) => setForm({ ...form, valor: event.target.value })} required step="0.01" type="number" value={form.valor} /></Label>
        <Label className="block">Fecha de expiración<Input className="mt-1 font-normal disabled:bg-slate-100" disabled={automatic} name="fecha_expiracion" onChange={(event) => setForm({ ...form, fecha_expiracion: event.target.value })} type="date" value={form.fecha_expiracion} /><span className="mt-1 block text-xs font-normal text-slate-500">Déjala vacía para vigencia indefinida.</span></Label>
        <Label className="flex items-center gap-2"><input checked={form.uso_unico} disabled={automatic} name="uso_unico" onChange={(event) => setForm({ ...form, uso_unico: event.target.checked })} type="checkbox" /> Cupón de uso único</Label>
        <Label className="flex items-center gap-2"><input checked={form.activo} name="activo" onChange={(event) => setForm({ ...form, activo: event.target.checked })} type="checkbox" /> Cupón activo</Label>
        {automatic && <><input name="nombre" type="hidden" value={form.nombre} /><input name="cliente_id" type="hidden" value={form.cliente_id} /><input name="servicio_id" type="hidden" value={form.servicio_id} /><input name="tipo_descuento" type="hidden" value={form.tipo_descuento} /><input name="valor" type="hidden" value={form.valor} /><input name="fecha_expiracion" type="hidden" value={form.fecha_expiracion} /><input name="uso_unico" type="hidden" value="on" /></>}
        {message && <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
        <div className="flex gap-3"><Button className="bg-jade text-white hover:bg-jade/90" disabled={pending} type="submit">{pending ? "Guardando..." : editing ? "Guardar cambios" : "Crear cupón"}</Button>{editing && <Button onClick={reset} type="button" variant="outline">Cancelar</Button>}</div>
      </div>
    </form></Card>
  </section>;
}
