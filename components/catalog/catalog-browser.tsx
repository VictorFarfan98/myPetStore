"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CatalogBrowserProps } from "./types/CatalogBrowserProps";
import type { CatalogBrowserRow } from "./types/CatalogBrowserRow";

export function CatalogBrowser({
  rows,
  title,
  singular,
  create,
  update,
  remove,
  speciesCatalog = false
}: CatalogBrowserProps) {
  const [form, setForm] = useState({ id: "", nombre: "", especie: "perro" as "perro" | "gato" | "otro", activo: true });
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function reset() {
    setEditing(false);
    setForm({ id: "", nombre: "", especie: "perro", activo: true });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await (editing ? update : create)(data);
      if (result.error) return setMessage({ text: result.error, error: true });
      const text = editing ? `${singular} actualizado.` : `${singular} creado.`;
      reset();
      setMessage({ text, error: false });
      router.refresh();
    });
  }

  function deleteRow(id: number) {
    if (!window.confirm(`¿Deseas desactivar ${singular.toLowerCase()}?`)) return;
    const data = new FormData();
    data.set("id", String(id));
    startTransition(async () => {
      const result = await remove(data);
      setMessage({ text: result.error ?? `${singular} desactivado.`, error: Boolean(result.error) });
      if (!result.error) router.refresh();
    });
  }

  return <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
    <Card className="p-5">
      <div className="mb-5"><h2 className="text-xl font-semibold text-ink">{title}</h2><p className="mt-1 text-sm text-slate-500">Administra los registros disponibles.</p></div>
      <DataTable rows={rows} columns={[
        { key: "nombre", header: "Nombre", render: (row) => <span className="font-semibold text-ink">{row.nombre}</span> },
        ...(speciesCatalog ? [{ key: "especie", header: "Especie", render: (row: CatalogBrowserRow) => row.especie === "gato" ? "Gato" : row.especie === "otro" ? "Otro" : "Perro" }] : []),
        { key: "estado", header: "Estado", render: (row) => <Badge variant="outline" className={row.activo ? "border-transparent bg-emerald-100 text-emerald-800" : "border-transparent bg-red-100 text-red-800"}>{row.activo ? "Activo" : "Inactivo"}</Badge> },
        { key: "acciones", header: "Acciones", render: (row) => <div className="flex gap-3"><Button className="h-auto p-0 font-semibold text-jade" onClick={() => { setEditing(true); setForm({ id: String(row.id), nombre: row.nombre, especie: row.especie ?? "perro", activo: row.activo }); }} size="sm" type="button" variant="link">Editar</Button><Button className="h-auto p-0 font-semibold text-red-700" onClick={() => deleteRow(row.id)} size="sm" type="button" variant="link">Eliminar</Button></div> }
      ]} />
    </Card>
    <Card className="h-fit p-5"><form onSubmit={submit}>
      <h2 className="text-xl font-semibold text-ink">{editing ? `Editar ${singular.toLowerCase()}` : `Nuevo ${singular.toLowerCase()}`}</h2>
      <div className="mt-5 space-y-4">
        <input name="id" type="hidden" value={form.id} />
        {speciesCatalog && <Label className="block">Especie<select className="focus-ring mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" disabled={editing} name="especie" onChange={(event) => setForm({ ...form, especie: event.target.value as "perro" | "gato" | "otro" })} required value={form.especie}><option value="perro">Perro</option><option value="gato">Gato</option><option value="otro">Otro</option></select>{editing && <input name="especie" type="hidden" value={form.especie} />}</Label>}
        <Label className="block">Nombre<Input className="mt-1 font-normal" name="nombre" onChange={(event) => setForm({ ...form, nombre: event.target.value })} required value={form.nombre} /></Label>
        <label className="flex items-center gap-2 text-sm font-medium text-ink"><input checked={form.activo} name="activo" onChange={(event) => setForm({ ...form, activo: event.target.checked })} type="checkbox" /> Registro activo</label>
        {message && <p className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
        <div className="flex gap-3"><Button className="bg-jade text-white hover:bg-jade/90" disabled={isPending} type="submit">{isPending ? "Guardando..." : editing ? "Guardar cambios" : "Crear"}</Button>{editing && <Button onClick={reset} type="button" variant="outline">Cancelar</Button>}</div>
      </div>
    </form></Card>
  </section>;
}
