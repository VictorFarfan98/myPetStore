"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, PenLine, Search, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatGuatemalaDateTime } from "@/lib/domain/date-time";
import { sizeLabels, speciesLabels } from "@/lib/labels";
import type { MascotaHistoryItem, MascotasPageData, Pet } from "@/lib/domain/types";
import { deleteMascota, getMascotaHistory } from "../actions";
import { PetFleaTreatmentHistory } from "./pet-flea-treatment-history";

export function MascotasDirectory({ data, page, initialQuery, onEdit, onMessage }: { data: MascotasPageData; page: number; initialQuery: string; onEdit: (pet: Pet) => void; onMessage: (message: { text: string; error: boolean }) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [histories, setHistories] = useState<Record<number, MascotaHistoryItem[]>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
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

  const totalPages = Math.ceil(data.total / data.pageSize);

  return (
    <section className="mt-6">
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ink">Directorio de mascotas</h2>
            <p className="mt-1 text-sm text-slate-500">{pets.length} mascota{pets.length === 1 ? "" : "s"} encontrada{pets.length === 1 ? "" : "s"}.</p>
          </div>
          <Label className="flex w-full max-w-md items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-2 lg:w-[28rem]">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <Input aria-label="Buscar en esta página" className="h-auto min-w-0 border-0 bg-transparent px-0 py-0 text-sm shadow-none focus-visible:ring-0" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en esta página" />
          </Label>
        </div>

        <div className="mt-5 space-y-3">
          {pets.map(({ pet, customer, history }) => (
            <article key={pet.id}>
              <Card className="border-slate-200 bg-cloud/30 p-4 shadow-none transition hover:border-jade/40 hover:bg-white">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex gap-3">
                  {pet.profilePhotoUrl ? <Image src={pet.profilePhotoUrl} alt={`Foto de ${pet.name}`} width={64} height={64} className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white text-jade"><UserRound className="h-7 w-7" aria-hidden="true" /></div>}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-ink">{pet.name}</h3>
                      <Badge variant="outline" className="border-transparent bg-white text-jade">{history ? `${history.length} cita${history.length === 1 ? "" : "s"}` : "Historial pendiente"}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{speciesLabels[pet.species]} · {pet.breed} · {sizeLabels[pet.size]}</p>
                    <p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><UserRound className="h-4 w-4 shrink-0 text-jade" aria-hidden="true" />{customer?.name} · {customer?.phone}</p>
                  </div>
                </div>
                <div className="grid gap-2 text-sm text-slate-600 lg:text-right">
                  <p className="font-semibold text-ink">Historial de servicios</p>
                  {!history && <Button variant="outline" size="sm" type="button" disabled={historyLoadingId === pet.id} onClick={() => void loadHistory(pet.id)}>{historyLoadingId === pet.id ? "Cargando historial..." : "Cargar historial"}</Button>}
                  {history?.slice(0, 2).map((appointment) => <p key={appointment.id}>{appointment.scheduledStart.slice(0, 10)} · {appointment.status}</p>)}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <Button className="h-auto px-0 py-0 text-jade" variant="link" size="sm" type="button" onClick={() => onEdit(pet)}>Editar</Button>
                <Button className="h-auto px-0 py-0 text-red-700" variant="link" size="sm" type="button" onClick={() => remove(pet.id)}>Eliminar</Button>
              </div>
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <Card className="border-0 bg-white p-3 text-sm text-slate-700 shadow-none"><p className="font-semibold text-ink">Salud</p><p className="mt-1">{pet.healthNotes}</p></Card>
                <Card className="border-0 bg-white p-3 text-sm text-slate-700 shadow-none"><p className="font-semibold text-ink">Comportamiento</p><p className="mt-1">{pet.behaviorNotes}</p></Card>
              </div>
              {history && <Card className="mt-4 border-0 bg-white p-3 shadow-none"><p className="font-semibold text-ink">Historial de servicios</p><div className="mt-3 overflow-hidden rounded-lg border border-slate-200"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Servicio</TableHead><TableHead>Estado</TableHead><TableHead>Entrega</TableHead><TableHead>Fotos</TableHead><TableHead>Detalle</TableHead></TableRow></TableHeader><TableBody>{history.map((appointment) => <TableRow key={appointment.id}><TableCell>{formatGuatemalaDateTime(appointment.scheduledStart)}</TableCell><TableCell><p>{appointment.serviceName} · {appointment.groomerName}</p><p className="mt-1 text-xs text-slate-500">{appointment.branchName}</p></TableCell><TableCell><Badge variant="outline">{appointment.status}</Badge></TableCell><TableCell><Badge variant="outline" className={`gap-1 border-transparent ${appointment.hasSignature ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{appointment.hasSignature ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <PenLine className="h-3.5 w-3.5" aria-hidden="true" />}{appointment.hasSignature ? "Firmado" : "Firma pendiente"}</Badge></TableCell><TableCell><Badge variant="secondary" className="gap-1"><Camera className="h-3.5 w-3.5" aria-hidden="true" />{appointment.hasPhotos ? "Fotos" : "Sin fotos"}</Badge></TableCell><TableCell className="whitespace-normal"><div className="space-y-1 text-sm"><p><span className="font-semibold">Indicaciones:</span> {appointment.notes || "Sin indicaciones"}</p><p><span className="font-semibold">Resultado:</span> {appointment.outcome}</p></div></TableCell></TableRow>)}</TableBody></Table></div></Card>}
                <PetFleaTreatmentHistory petId={pet.id} />
              </Card>
            </article>
          ))}
          {!pets.length && <div className="rounded-lg border border-dashed border-slate-300 bg-cloud px-4 py-10 text-center text-sm text-slate-500">No encontramos mascotas con ese filtro.</div>}
        </div>

        {totalPages > 1 && <div className="mt-5 flex items-center justify-between"><Button className="text-slate-700 disabled:opacity-40" variant="outline" size="sm" type="button" disabled={page <= 1} onClick={() => router.push(`/mascotas?page=${page - 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)}>Anterior</Button><span className="text-sm text-slate-500">Página {page} de {totalPages}</span><Button className="text-slate-700 disabled:opacity-40" variant="outline" size="sm" type="button" disabled={page >= totalPages} onClick={() => router.push(`/mascotas?page=${page + 1}${initialQuery ? `&q=${encodeURIComponent(initialQuery)}` : ""}`)}>Siguiente</Button></div>}
      </Card>
    </section>
  );
}
