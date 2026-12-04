"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Customer } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCliente, updateCliente } from "../actions";

const emptyForm = { id: "", nombre: "", telefono: "", email: "", whatsapp_opt_in: false, sms_opt_in: false, notas: "", activo: true };

export function ClienteForm({ customer, message, isPending, startTransition, onMessage, onCancelEdit }: { customer: Customer | null; message: { text: string; error: boolean } | null; isPending: boolean; startTransition: (callback: () => void) => void; onMessage: (message: { text: string; error: boolean } | null) => void; onCancelEdit: () => void }) {
  const initialForm = customer ? { id: String(customer.id), nombre: customer.name, telefono: customer.phone, email: customer.email, whatsapp_opt_in: customer.whatsappOptIn, sms_opt_in: Boolean(customer.smsOptIn), notas: customer.notes, activo: true } : emptyForm;
  const [form, setForm] = useState(initialForm);
  const router = useRouter();
  const editing = Boolean(form.id);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = editing ? await updateCliente(new FormData(event.currentTarget)) : await createCliente(new FormData(event.currentTarget));
      if (result.error) return onMessage({ text: result.error, error: true });
      setForm(emptyForm);
      onCancelEdit();
      onMessage({ text: editing ? "Cliente actualizado." : "Cliente creado.", error: false });
      router.refresh();
    });
  }

  return <Card className="h-fit p-5">
    <form onSubmit={submit}>
    <h2 className="text-xl font-semibold text-ink">{editing ? "Editar cliente" : "Nuevo cliente"}</h2>
    <div className="mt-5 space-y-4">
      <input name="id" type="hidden" value={form.id} />
      <Label className="block">Nombre<Input className="mt-1" name="nombre" required value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} /></Label>
      <Label className="block">Teléfono<Input className="mt-1" name="telefono" required type="tel" value={form.telefono} onChange={(event) => setForm({ ...form, telefono: event.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">8 dígitos o formato E.164.</span></Label>
      <Label className="block">Correo electrónico<Input className="mt-1" name="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Label>
      <div className="space-y-2 text-sm"><Label className="flex items-center gap-2"><input name="whatsapp_opt_in" type="checkbox" checked={form.whatsapp_opt_in} onChange={(event) => setForm({ ...form, whatsapp_opt_in: event.target.checked })} /> Acepta WhatsApp</Label><Label className="flex items-center gap-2"><input name="sms_opt_in" type="checkbox" checked={form.sms_opt_in} onChange={(event) => setForm({ ...form, sms_opt_in: event.target.checked })} /> Acepta SMS</Label></div>
      <Label className="block">Notas<Textarea className="mt-1" name="notas" rows={3} value={form.notas} onChange={(event) => setForm({ ...form, notas: event.target.value })} /></Label>
      {message && <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
      <div className="flex gap-3"><Button disabled={isPending} type="submit">{isPending ? "Guardando..." : editing ? "Guardar cambios" : "Crear cliente"}</Button>{editing && <Button variant="outline" type="button" onClick={() => { setForm(emptyForm); onCancelEdit(); onMessage(null); }}>Cancelar</Button>}</div>
    </div>
    </form>
  </Card>;
}
