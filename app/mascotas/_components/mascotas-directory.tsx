"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, PenLine, Search, UserRound } from "lucide-react";
import { formatGuatemalaDateTime } from "@/lib/domain/date-time";
import { sizeLabels, speciesLabels } from "@/lib/labels";
import type { Customer, MascotaHistoryItem, MascotasPageData, Pet } from "@/lib/domain/types";
import { deleteMascota, getMascotaHistory } from "../actions";

export function MascotasDirectory({ data, page, initialQuery, onEdit, onMessage }: { data: MascotasPageData; page: number; initialQuery: string; onEdit: (pet: Pet) => void; onMessage: (message: { text: string; error: boolean }) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [histories, setHistories] = useState<Record<number, MascotaHistoryItem[]>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (query === initialQuery) return;
    const timeout = window.setTimeout(() => router.replace(`/mascotas?page=1${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`), 300);
    return () => window.clearTimeout(timeout);
  }, [initialQuery, query, router]);

  const normalizedQuery = query.trim().toLowerCase();
  const pets = data.pets
    .map((pet) => ({ pet, customer: data.customers.find((item) => item.id === pet.customerId), history: histories[pet.id] }))
    .filter(({ pet, customer }) => !normalizedQuery || pet.name.toLowerCase().includes(normalizedQuery) || pet.breed.toLowerCase().includes(normalizedQuery) || speciesLabels[pet.species].toLowerCase().includes(normalizedQuery) || customer?.name.toLowerCase().includes(normalizedQuery) || customer?.phone.toLowerCase().includes(normalizedQuery));

  async function loadHistory(petId: number) {
    setHistoryLoadingId(petId);
    const result = await getMascotaHistory(petId);
    setHistoryLoadingId(null);
    if (result.error) return onMessage({ text: result.error, error: true });
    setHistories((current) => ({ ...current, [petId]: result.history ?? [] }));
  }

  function remove(id: number) {
    if (!window.confirm("¿Deseas desactivar esta mascota?")) return;
    const formData = new FormData();
    formData.set("id", String(id));
    startTransition(async () => {
      const result = await deleteMascota(formData);
      onMessage({ text: result.error ?? "Mascota desactivada.", error: Boolean(result.error) });
      if (!result.error) router.refresh();
    });
  }

  return <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-panel">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><h2 className="text-xl font-semibold text-ink">Directorio de mascotas</h2><p className="mt-1 text-sm text-slate-500">{pets.length} mascota{pets.length === 1 ? "" : "s"} encontrada{pets.length === 1 ? "" : "s"}.</p></div><label className="focus-ring flex w-full max-w-md items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm lg:w-[28rem]"><Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /><input className="w-full bg-transparent outline-none placeholder:text-slate-400" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en esta página" /></label></div>
    <div className="mt-5 space-y-3">{pets.map(({ pet, customer, history }) => <article key={pet.id} className="rounded-lg border border-slate-200 bg-cloud/30 p-4 transition hover:border-jade/40 hover:bg-white"><div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div className="flex gap-3">{pet.profilePhotoUrl ? <Image src={pet.profilePhotoUrl} alt={`Foto de ${pet.name}`} width={64} height={64} className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white text-jade"><UserRound className="h-7 w-7" aria-hidden="true" /></div>}<div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold text-ink">{pet.name}</h3><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-jade">{history ? `${history.length} cita${history.length === 1 ? "" : "s"}` : "Historial pendiente"}</span></div><p className="mt-1 text-sm text-slate-500">{speciesLabels[pet.species]} · {pet.breed} · {sizeLabels[pet.size]}</p><p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><UserRound className="h-4 w-4 shrink-0 text-jade" aria-hidden="true" />{customer?.name} · {customer?.phone}</p></div></div><div className="grid gap-2 text-sm text-slate-600 lg:text-right"><p className="font-semibold text-ink">Historial de servicios</p>{!history && <button type="button" disabled={historyLoadingId === pet.id} onClick={() => void loadHistory(pet.id)} className="focus-ring rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700">{historyLoadingId === pet.id ? "Cargando historial..." : "Cargar historial"}</button>}{history?.slice(0, 2).map((appointment) => <p key={appointment.id}>{appointment.scheduledStart.slice(0, 10)} · {appointment.status}</p>)}</div></div><div className="mt-4 flex flex-wrap gap-3 text-sm"><button className="font-semibold text-jade hover:underline" type="button" onClick={() => onEdit(pet)}>Editar</button><button className="font-semibold text-red-700 hover:underline" type="button" onClick={() => remove(pet.id)}>Eliminar</button></div><div className="mt-4 grid gap-3 lg:grid-cols-2"><div className="rounded-lg bg-white p-3 text-sm text-slate-700"><p className="font-semibold text-ink">Salud</p><p className="mt-1">{pet.healthNotes}</p></div><div className="rounded-lg bg-white p-3 text-sm text-slate-700"><p className="font-semibold text-ink">Comportamiento</p><p className="mt-1">{pet.behaviorNotes}</p></div></div>{history && <div className="mt-4 rounded-lg bg-white p-3"><p className="font-semibold text-ink">Historial de servicios</p><div className="mt-3 space-y-3">{history.map((appointment) => <div key={appointment.id} className="rounded-lg border border-slate-200 bg-cloud/40 p-3"><div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between"><div><p className="text-sm font-semibold text-ink">{formatGuatemalaDateTime(appointment.scheduledStart)}</p><p className="mt-1 text-sm text-slate-600">{appointment.serviceName} · {appointment.groomerName}</p><p className="mt-1 text-xs text-slate-500">{appointment.branchName}</p></div><div className="flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-full bg-white px-2.5 py-1 text-slate-700">{appointment.status}</span><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${appointment.hasSignature ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{appointment.hasSignature ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <PenLine className="h-3.5 w-3.5" aria-hidden="true" />}{appointment.hasSignature ? "Firmado" : "Firma pendiente"}</span><span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700"><Camera className="h-3.5 w-3.5" aria-hidden="true" />{appointment.hasPhotos ? "Fotos" : "Sin fotos"}</span></div></div><div className="mt-3 grid gap-2 text-sm text-slate-700 md:grid-cols-2"><p className="rounded-lg bg-white p-2"><span className="block text-xs font-semibold uppercase text-slate-500">Indicaciones</span>{appointment.notes || "Sin indicaciones"}</p><p className="rounded-lg bg-white p-2"><span className="block text-xs font-semibold uppercase text-slate-500">Resultado</span>{appointment.outcome}</p></div></div>)}</div></div>}</article>)}{!pets.length && <div className="rounded-lg border border-dashed border-slate-300 bg-cloud px-4 py-10 text-center text-sm text-slate-500">No encontramos mascotas con ese filtro.</div>}</div>
    {Math.ceil(data.total / data.pageSize) > 1 && <div className="mt-5 flex items-center justify-between"><button className="focus-ring rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40" type="button" disabled={page <= 1} onClick={() => router.push(`/mascotas?page=${page - 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)}>Anterior</button><span className="text-sm text-slate-500">Página {page} de {Math.ceil(data.total / data.pageSize)}</span><button className="focus-ring rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40" type="button" disabled={page >= Math.ceil(data.total / data.pageSize)} onClick={() => router.push(`/mascotas?page=${page + 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)}>Siguiente</button></div>}
  </section>;
}
