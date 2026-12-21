"use client";

import { Camera, CheckCircle2, PenLine } from "lucide-react";
import { useState } from "react";
import { loadHojaPhotos } from "@/app/hojas/service-record-actions";
import { PhotoPreviews } from "@/components/service-photos/photo-previews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatGuatemalaDateTime } from "@/lib/domain/date-time";
import type { MascotaHistoryItem } from "@/lib/domain/types/MascotaHistoryItem";

export function ServiceHistoryRow({ appointment }: { appointment: MascotaHistoryItem }) {
  const [gallery, setGallery] = useState<Partial<Awaited<ReturnType<typeof loadHojaPhotos>>> | null>(null);
  const galleryId = `service-photos-${appointment.id}`;
  const { recordId } = appointment;

  async function openGallery(id: number) {
    const pending = {};
    setGallery(pending);
    const result = await loadHojaPhotos(id).catch(() => ({ error: "No se pudieron cargar las fotos." }));
    setGallery((current) => current === pending ? result : current);
  }

  return (
    <>
      <TableRow>
        <TableCell>{formatGuatemalaDateTime(appointment.scheduledStart)}</TableCell>
        <TableCell>
          <p>{appointment.serviceName} · {appointment.groomerName}</p>
          <p className="mt-1 text-xs text-slate-500">{appointment.branchName}</p>
        </TableCell>
        <TableCell><Badge variant="outline">{appointment.status}</Badge></TableCell>
        <TableCell>
          <Badge variant="outline" className={`gap-1 border-transparent ${appointment.hasSignature ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
            {appointment.hasSignature ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <PenLine className="h-3.5 w-3.5" aria-hidden="true" />}
            {appointment.hasSignature ? "Firmado" : "Firma pendiente"}
          </Badge>
        </TableCell>
        <TableCell>
          {appointment.hasPhotos && recordId !== null ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={gallery !== null}
              aria-controls={gallery ? galleryId : undefined}
              onClick={() => gallery ? setGallery(null) : void openGallery(recordId)}
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {gallery ? "Ocultar fotos" : "Ver fotos"}
            </Button>
          ) : <Badge variant="secondary">Sin fotos</Badge>}
        </TableCell>
        <TableCell className="whitespace-normal">
          <div className="space-y-1 text-sm">
            <p><span className="font-semibold">Indicaciones:</span> {appointment.notes || "Sin indicaciones"}</p>
            <p><span className="font-semibold">Resultado:</span> {appointment.outcome}</p>
          </div>
        </TableCell>
      </TableRow>
      {gallery && recordId !== null && (
        <TableRow>
          <TableCell colSpan={6} className="whitespace-normal bg-cloud/30">
            <div id={galleryId} className="sticky left-4 max-w-[70vw] space-y-4 sm:max-w-none">
              {gallery.error ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p role="alert" className="text-rose-700">{gallery.error}</p>
                  <Button type="button" size="sm" variant="outline" onClick={() => void openGallery(recordId)}>Reintentar</Button>
                </div>
              ) : gallery.photos ? (
                gallery.photos.length ? (
                  <>
                    <PhotoPreviews label="Fotos de ingreso" urls={gallery.photos.filter((photo) => photo.moment === "ingreso").map((photo) => photo.url)} />
                    <PhotoPreviews label="Fotos de entrega" urls={gallery.photos.filter((photo) => photo.moment === "egreso").map((photo) => photo.url)} />
                  </>
                ) : <p role="status" className="text-slate-500">No hay fotos disponibles para este servicio.</p>
              ) : <p role="status" className="text-slate-500">Cargando fotos…</p>}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
