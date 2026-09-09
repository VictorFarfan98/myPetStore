"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { searchClientes } from "@/app/clientes/actions";
import type { Customer, MascotasPageData, Pet } from "@/lib/domain/types";
import { sizeLabels } from "@/lib/labels";
import { createMascota, updateMascota } from "../actions";

const emptyForm = { id: "", cliente_id: "", nombre: "", especie: "perro", raza: "", tamano_id: "", fecha_nacimiento: "", notas_salud: "", notas_comportamiento: "", intervalo_preferido_dias: "", cliente_nombre: "", cliente_telefono: "", cliente_email: "", cliente_notas: "", cliente_whatsapp_opt_in: false, cliente_sms_opt_in: false };

function formForPet(data: MascotasPageData, pet: Pet) {
  const customer = data.customers.find((item) => item.id === pet.customerId);
  const size = (data.sizes ?? []).find((item) => item.species === pet.species && item.name.toLowerCase() === sizeLabels[pet.size].toLowerCase());
  return { form: { ...emptyForm, id: String(pet.id), cliente_id: String(pet.customerId), nombre: pet.name, especie: pet.species, raza: pet.breed, tamano_id: String(size?.id ?? ""), fecha_nacimiento: pet.birthdate?.slice(0, 10) ?? "", notas_salud: pet.healthNotes, notas_comportamiento: pet.behaviorNotes, cliente_nombre: customer?.name ?? "" }, customerSearch: customer ? `${customer.name} · ${customer.phone}` : "" };
}

export function MascotaForm({ data, editingPet, message, onMessage, onCancelEdit }: { data: MascotasPageData; editingPet: Pet | null; message: { text: string; error: boolean } | null; onMessage: (message: { text: string; error: boolean } | null) => void; onCancelEdit: () => void }) {
  const initial = editingPet ? formForPet(data, editingPet) : { form: emptyForm, customerSearch: "" };
  const [form, setForm] = useState(initial.form);
  const [customerSearch, setCustomerSearch] = useState(initial.customerSearch);
  const [newClient, setNewClient] = useState(false);
  const [customerOptions, setCustomerOptions] = useState<Array<Pick<Customer, "id" | "name" | "phone">>>(data.customers);
  const [isPending, startTransition] = useTransition();
  const [isSearchingCustomers, startCustomerSearch] = useTransition();
  const router = useRouter();
  const editing = Boolean(form.id);

  useEffect(() => {
    const value = customerSearch.trim();
    if (newClient || value.length < 2 || value.includes(" · ")) return;
    const timeout = window.setTimeout(() => startCustomerSearch(async () => {
      const result = await searchClientes(value);
      if (result.customers) setCustomerOptions(result.customers);
    }), 300);
    return () => window.clearTimeout(timeout);
  }, [customerSearch, data.customers, newClient]);

  function update(field: string, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!newClient) {
      const selected = customerOptions.find((customer) => `${customer.name} · ${customer.phone}` === formData.get("cliente_busqueda"));
      if (!selected) return onMessage({ text: "Selecciona un cliente existente o crea uno nuevo.", error: true });
      formData.set("cliente_id", String(selected.id));
    }
    startTransition(async () => {
      const result = editing ? await updateMascota(formData) : await createMascota(formData);
      if (result.error) return onMessage({ text: result.error, error: true });
      setForm(emptyForm);
      setCustomerSearch("");
      setNewClient(false);
      onCancelEdit();
      onMessage({ text: editing ? "Mascota actualizada." : "Mascota creada.", error: false });
      router.refresh();
    });
  }

  return <form className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-panel" onSubmit={submit}>
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="text-xl font-semibold text-ink">{editing ? "Editar mascota" : "Nueva mascota"}</h2><p className="mt-1 text-sm text-slate-500">La mascota se guarda activa y debe quedar vinculada a un cliente.</p></div></div>
    <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <label className="block text-sm font-medium text-ink">Nombre<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="nombre" required value={form.nombre} onChange={(event) => update("nombre", event.target.value)} /></label>
      <label className="block text-sm font-medium text-ink">Cliente existente<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal disabled:bg-slate-100" name="cliente_busqueda" list="clientes" disabled={newClient} value={newClient ? "" : customerSearch} onChange={(event) => { const value = event.target.value; setCustomerSearch(value); if (value.trim().length < 2) setCustomerOptions(data.customers); }} /></label>
      <datalist id="clientes">{customerOptions.map((customer) => <option key={customer.id} value={`${customer.name} · ${customer.phone}`} />)}</datalist>
      {isSearchingCustomers && <p className="text-xs text-slate-500" role="status">Buscando clientes...</p>}
      <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" disabled={editing} checked={newClient} onChange={(event) => { setNewClient(event.target.checked); update("cliente_nombre", ""); }} /> Crear cliente nuevo</label>
      <label className="block text-sm font-medium text-ink">Especie<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="especie" value={form.especie} onChange={(event) => setForm((current) => ({ ...current, especie: event.target.value, tamano_id: "" }))}><option value="perro">Perro</option><option value="gato">Gato</option><option value="otro">Otro</option></select></label>
      <label className="block text-sm font-medium text-ink">Raza<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="raza" value={form.raza} onChange={(event) => update("raza", event.target.value)} /></label>
      <label className="block text-sm font-medium text-ink">{form.especie === "gato" ? "Tipo de pelo" : "Tamaño"}<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="tamano_id" required value={form.tamano_id} onChange={(event) => update("tamano_id", event.target.value)}><option value="">Seleccionar</option>{(data.sizes ?? []).filter((size) => size.species === form.especie).map((size) => <option key={size.id} value={size.id}>{size.name}</option>)}</select></label>
      <label className="block text-sm font-medium text-ink">Fecha de nacimiento<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="fecha_nacimiento" type="date" value={form.fecha_nacimiento} onChange={(event) => update("fecha_nacimiento", event.target.value)} /></label>
      <label className="block text-sm font-medium text-ink">Intervalo preferido (días)<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="intervalo_preferido_dias" type="number" min="1" value={form.intervalo_preferido_dias} onChange={(event) => update("intervalo_preferido_dias", event.target.value)} /></label>
      <label className="block text-sm font-medium text-ink md:col-span-2">Notas de salud<textarea className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="notas_salud" rows={2} value={form.notas_salud} onChange={(event) => update("notas_salud", event.target.value)} /></label>
      <label className="block text-sm font-medium text-ink md:col-span-2">Notas de comportamiento<textarea className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="notas_comportamiento" rows={2} value={form.notas_comportamiento} onChange={(event) => update("notas_comportamiento", event.target.value)} /></label>
    </div>
    {newClient && <div className="mt-4 rounded-lg bg-cloud p-4"><p className="font-semibold text-ink">Nuevo cliente</p><div className="mt-3 grid gap-4 md:grid-cols-2"><label className="block text-sm font-medium text-ink">Nombre<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="cliente_nombre" required value={form.cliente_nombre} onChange={(event) => update("cliente_nombre", event.target.value)} /></label><label className="block text-sm font-medium text-ink">Teléfono<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="cliente_telefono" required type="tel" value={form.cliente_telefono} onChange={(event) => update("cliente_telefono", event.target.value)} /></label><label className="block text-sm font-medium text-ink md:col-span-2">Correo electrónico<input className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="cliente_email" type="email" value={form.cliente_email} onChange={(event) => update("cliente_email", event.target.value)} /></label><div className="flex gap-4 text-sm md:col-span-2"><label><input name="cliente_whatsapp_opt_in" type="checkbox" checked={form.cliente_whatsapp_opt_in} onChange={(event) => update("cliente_whatsapp_opt_in", event.target.checked)} /> Acepta WhatsApp</label><label><input name="cliente_sms_opt_in" type="checkbox" checked={form.cliente_sms_opt_in} onChange={(event) => update("cliente_sms_opt_in", event.target.checked)} /> Acepta SMS</label></div><label className="block text-sm font-medium text-ink md:col-span-2">Notas<textarea className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" name="cliente_notas" rows={2} value={form.cliente_notas} onChange={(event) => update("cliente_notas", event.target.value)} /></label></div></div>}
    <input type="hidden" name="id" value={form.id} /><input type="hidden" name="cliente_id" value={form.cliente_id} />
    {message && <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
    <div className="mt-4 flex gap-3"><button className="focus-ring rounded-lg bg-jade px-4 py-2.5 font-semibold text-white disabled:opacity-60" disabled={isPending} type="submit">{isPending ? "Guardando..." : editing ? "Guardar cambios" : "Crear mascota"}</button>{editing && <button className="focus-ring rounded-lg border border-slate-300 px-4 py-2.5 font-semibold text-slate-700" type="button" onClick={() => { setForm(emptyForm); setCustomerSearch(""); setNewClient(false); onCancelEdit(); onMessage(null); }}>Cancelar</button>}</div>
  </form>;
}
