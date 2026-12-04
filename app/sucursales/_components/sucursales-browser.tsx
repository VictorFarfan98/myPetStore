"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SucursalRow } from "@/lib/infrastructure/rpc/types";
import { createSucursal, deleteSucursal, updateSucursal } from "../actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const emptyForm = { id: "", nombre: "", direccion: "", telefono: "", activo: true };

export function SucursalesBrowser({ rows }: { rows: SucursalRow[] }) {
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const editing = Boolean(form.id);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = editing ? await updateSucursal(data) : await createSucursal(data);
      if (result.error) return setMessage({ text: result.error, error: true });
      setForm(emptyForm);
      setMessage({ text: editing ? "Sucursal actualizada." : "Sucursal creada.", error: false });
      router.refresh();
    });
  }

  function remove(id: number) {
    if (!window.confirm("¿Deseas desactivar esta sucursal?")) return;
    const data = new FormData();
    data.set("id", String(id));
    startTransition(async () => {
      const result = await deleteSucursal(data);
      setMessage({ text: result.error ?? "Sucursal eliminada.", error: Boolean(result.error) });
      if (!result.error) router.refresh();
    });
  }

  return (
    <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="p-5">
        <div className="mb-5"><h2 className="text-xl font-semibold text-ink">Sucursales activas</h2><p className="mt-1 text-sm text-slate-500">{rows.length} registro{rows.length === 1 ? "" : "s"} disponible{rows.length === 1 ? "" : "s"}.</p></div>
        <DataTable rows={rows} columns={[
          { key: "nombre", header: "Nombre", render: (row) => <span className="font-semibold text-ink">{row.nombre}</span> },
          { key: "direccion", header: "Dirección", render: (row) => row.direccion },
          { key: "telefono", header: "Teléfono", render: (row) => row.telefono },
          { key: "estado", header: "Estado", render: (row) => <Badge variant="outline" className={row.activo ? "border-transparent bg-emerald-100 text-emerald-800" : "border-transparent bg-red-100 text-red-800"}>{row.activo ? "Activa" : "Inactiva"}</Badge> },
          { key: "acciones", header: "Acciones", render: (row) => <div className="flex gap-3"><Button className="h-auto p-0 font-semibold text-jade" onClick={() => setForm({ id: String(row.id), nombre: row.nombre, direccion: row.direccion, telefono: row.telefono, activo: row.activo })} size="sm" type="button" variant="link">Editar</Button><Button className="h-auto p-0 font-semibold text-red-700" onClick={() => remove(row.id)} size="sm" type="button" variant="link">Eliminar</Button></div> }
        ]} />
      </Card>
      <Card className="h-fit p-5"><form onSubmit={submit}>
        <h2 className="text-xl font-semibold text-ink">{editing ? "Editar sucursal" : "Nueva sucursal"}</h2>
        <div className="mt-5 space-y-4">
          {([["nombre", "Nombre", "text"], ["direccion", "Dirección", "text"], ["telefono", "Teléfono", "tel"]] as const).map(([name, label, type]) => <Label className="block" key={name}>{label}<Input className="mt-1 font-normal" name={name} onChange={(event) => setForm({ ...form, [name]: event.target.value })} required type={type} value={form[name]} />{name === "telefono" && <span className="mt-1 block text-xs font-normal text-slate-500">Puedes ingresar 8 dígitos; se guardará como +502XXXXXXXX.</span>}</Label>)}
          <label className="flex items-center gap-2 text-sm font-medium text-ink"><input checked={form.activo} name="activo" onChange={(event) => setForm({ ...form, activo: event.target.checked })} type="checkbox" /> Sucursal activa</label>
          {message && <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
          <div className="flex gap-3"><Button className="bg-jade text-white hover:bg-jade/90" disabled={isPending} type="submit">{isPending ? "Guardando..." : editing ? "Guardar cambios" : "Crear sucursal"}</Button>{editing && <Button onClick={() => setForm(emptyForm)} type="button" variant="outline">Cancelar</Button>}</div>
        </div>
      </form></Card>
    </section>
  );
}
