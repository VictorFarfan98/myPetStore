"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import { createPaquete, updatePaquete } from "../actions";
import type { PackageItem } from "./types/PackageItem";

const emptyForm = { id: "", nombre: "", precio: "", vigencia_dias: "90" };

function initialEditorState(services: { id: number; nombre: string }[], pkg: PaqueteRow | null) {
  return pkg
    ? { form: { id: String(pkg.id), nombre: pkg.nombre, precio: String(pkg.precio), vigencia_dias: String(pkg.vigencia_dias) }, items: pkg.servicios.map((item) => ({ servicio_id: item.servicio_id, cantidad: item.cantidad })), serviceToAdd: String(pkg.servicios[0]?.servicio_id ?? services[0]?.id ?? "") }
    : { form: emptyForm, items: [], serviceToAdd: String(services[0]?.id ?? "") };
}

export function PackageEditor({ services, editingPackage, message, pending, startTransition, onMessage, onClearEditing }: { services: { id: number; nombre: string }[]; editingPackage: PaqueteRow | null; message: { text: string; error: boolean } | null; pending: boolean; startTransition: (callback: () => void) => void; onMessage: (message: { text: string; error: boolean } | null) => void; onClearEditing: () => void }) {
  const initial = initialEditorState(services, editingPackage);
  const [form, setForm] = useState(initial.form);
  const [items, setItems] = useState<PackageItem[]>(initial.items);
  const [serviceToAdd, setServiceToAdd] = useState(initial.serviceToAdd);
  const router = useRouter();
  const serviceNames = new Map(services.map((service) => [service.id, service.nombre]));
  const editing = Boolean(form.id);

  function addService() {
    const serviceId = Number(serviceToAdd);
    if (!Number.isInteger(serviceId) || serviceId < 1) return;
    setItems((current) => current.some((item) => item.servicio_id === serviceId) ? current : [...current, { servicio_id: serviceId, cantidad: 1 }]);
  }

  function changeQuantity(serviceId: number, delta: number) {
    setItems((current) => current.map((item) => item.servicio_id === serviceId ? { ...item, cantidad: Math.max(1, Math.min(99, item.cantidad + delta)) } : item));
  }

  function resetForm() {
    setForm(emptyForm);
    setItems([]);
    setServiceToAdd(String(services[0]?.id ?? ""));
    onClearEditing();
    onMessage(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onMessage(null);
    const data = new FormData(event.currentTarget);
    data.set("servicios", JSON.stringify(items));
    const wasEditing = editing;
    startTransition(async () => {
      const result = wasEditing ? await updatePaquete(data) : await createPaquete(data);
      if ("error" in result) return onMessage({ text: result.error, error: true });
      resetForm();
      onMessage({ text: wasEditing ? "Paquete actualizado." : "Paquete creado.", error: false });
      router.refresh();
    });
  }

  return <form className="h-fit rounded-lg border border-slate-200 bg-white p-5 shadow-panel" onSubmit={submit}>
    <h2 className="text-xl font-semibold text-ink">{editing ? "Editar paquete" : "Nuevo paquete"}</h2>
    <p className="mt-1 text-sm text-slate-500">{editing ? "Los cambios aplican a futuras asignaciones; las compras existentes conservan sus cupones." : "Cada unidad incluida generará un cupón de servicio al asignarlo."}</p>
    <div className="mt-5 space-y-4">
      <input name="paquete_id" type="hidden" value={form.id} />
      <label className="block text-sm font-medium text-ink" htmlFor="paquete-nombre">Nombre<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" id="paquete-nombre" name="nombre" onChange={(event) => setForm({ ...form, nombre: event.target.value })} required value={form.nombre} /></label>
      <label className="block text-sm font-medium text-ink" htmlFor="paquete-precio">Precio del paquete (GTQ)<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" id="paquete-precio" min="0.01" name="precio" onChange={(event) => setForm({ ...form, precio: event.target.value })} required step="0.01" type="number" value={form.precio} /></label>
      <label className="block text-sm font-medium text-ink" htmlFor="paquete-vigencia">Válido por (días)<span className="mt-1 block text-xs font-normal text-slate-500">La cuenta inicia al asignar el paquete al cliente.</span><input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" id="paquete-vigencia" min="1" name="vigencia_dias" onChange={(event) => setForm({ ...form, vigencia_dias: event.target.value })} required type="number" value={form.vigencia_dias} /></label>
      <div><p className="text-sm font-medium text-ink">Servicios incluidos</p><div className="mt-1 flex gap-2"><label className="sr-only" htmlFor="paquete-servicio">Servicio</label><select className="focus-ring min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5" id="paquete-servicio" onChange={(event) => setServiceToAdd(event.target.value)} value={serviceToAdd}><option value="">Selecciona un servicio</option>{services.map((service) => <option key={service.id} value={service.id}>{service.nombre}</option>)}</select><button className="focus-ring inline-flex items-center gap-1 rounded-lg border border-jade px-3 py-2 font-semibold text-jade disabled:opacity-50" disabled={!serviceToAdd || items.some((item) => item.servicio_id === Number(serviceToAdd))} onClick={addService} type="button"><Plus className="h-4 w-4" aria-hidden="true" />Agregar</button></div><div className="mt-3 space-y-2">{items.map((item) => <div className="flex items-center gap-2 rounded-lg bg-cloud px-3 py-2" key={item.servicio_id}><span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{serviceNames.get(item.servicio_id) ?? `Servicio #${item.servicio_id}`}</span><button aria-label={`Disminuir cantidad de ${serviceNames.get(item.servicio_id) ?? "servicio"}`} className="focus-ring rounded border border-slate-300 bg-white p-1 text-slate-600 disabled:opacity-40" disabled={item.cantidad <= 1} onClick={() => changeQuantity(item.servicio_id, -1)} type="button"><Minus className="h-4 w-4" aria-hidden="true" /></button><span className="w-6 text-center text-sm font-semibold" aria-label={`Cantidad ${item.cantidad}`}>{item.cantidad}</span><button aria-label={`Aumentar cantidad de ${serviceNames.get(item.servicio_id) ?? "servicio"}`} className="focus-ring rounded border border-slate-300 bg-white p-1 text-slate-600 disabled:opacity-40" disabled={item.cantidad >= 99} onClick={() => changeQuantity(item.servicio_id, 1)} type="button"><Plus className="h-4 w-4" aria-hidden="true" /></button><button aria-label={`Quitar ${serviceNames.get(item.servicio_id) ?? "servicio"}`} className="focus-ring rounded p-1 text-red-700 hover:bg-red-50" onClick={() => setItems((current) => current.filter((currentItem) => currentItem.servicio_id !== item.servicio_id))} type="button"><Trash2 className="h-4 w-4" aria-hidden="true" /></button></div>)}{!items.length && <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">Agrega los servicios que incluirá el paquete.</p>}</div></div>
      <input name="servicios" type="hidden" value={JSON.stringify(items)} />
      {message && <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
      <div className="flex gap-2"><button className="focus-ring flex-1 rounded-lg bg-jade px-4 py-2.5 font-semibold text-white disabled:opacity-60" disabled={pending || items.length === 0} type="submit">{pending ? "Guardando..." : editing ? "Guardar cambios" : "Crear paquete"}</button>{editing && <button className="focus-ring rounded-lg border border-slate-300 px-4 py-2.5 font-semibold text-slate-700" disabled={pending} onClick={resetForm} type="button">Cancelar</button>}</div>
    </div>
  </form>;
}
