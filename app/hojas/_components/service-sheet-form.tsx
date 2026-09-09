"use client";

import { useState } from "react";
import { LoaderCircle, Save, Trash2 } from "lucide-react";
import type { AppData, GroomingRecord } from "@/lib/domain/types";
import { uploadServicePhotos } from "@/lib/infrastructure/storage";
import { deleteHoja, saveHoja } from "../service-record-actions";
import { PhotoPreviews } from "./photo-previews";
import { SignaturePad } from "./signature-pad";

const conditions = ["Heridas visibles", "Raspones", "Piel irritada / enrojecida", "Costras", "Inflamacion", "Cojera", "Dolor al tocar"];
const parasites = ["Pulgas", "Garrapatas", "Piojos"];

function hasActionError(result: unknown): result is { error: string } {
  return typeof result === "object" && result !== null && "error" in result && typeof result.error === "string";
}

export function ServiceSheetForm({ data, appointmentId, record, canDelete, photosLoading, onClose, onSaved, onRefresh }: { data: AppData; appointmentId: number; record?: GroomingRecord; canDelete: boolean; photosLoading?: boolean; onClose: () => void; onSaved: (result: { completed?: boolean; recordId?: number; groomerId?: number }) => void; onRefresh: () => void }) {
  const appointment = data.appointments.find((item) => item.id === appointmentId)!;
  const pet = data.pets.find((item) => item.id === appointment.petId)!;
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [clientSigning, setClientSigning] = useState(false);
  const [hasSignature, setHasSignature] = useState(Boolean(record?.intakeSignatureImageUrl));
  const [serviceId, setServiceId] = useState(String(record?.serviceId ?? appointment.serviceIds[0]));
  const [usePromotion, setUsePromotion] = useState(Boolean(record?.usesPromotion));
  const [additionalIds, setAdditionalIds] = useState<number[]>(record?.additionalServiceIds ?? []);
  const [additionalTouched, setAdditionalTouched] = useState(false);
  const [selected, setSelected] = useState([...(record?.conditions ?? []), ...(record?.parasites ?? [])]);
  const primaryServices = data.services.filter((service) => !service.additional);
  const additionalServices = data.services.filter((service) => service.additional && service.active && service.price);
  const selectedPrice = data.serviceDurations?.find((item) => item.serviceId === Number(serviceId) && item.species === pet.species && item.size === pet.size);
  const toggle = (value: string) => setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  const toggleAdditional = (id: number) => { setAdditionalTouched(true); setAdditionalIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setMessage("");
    const form = new FormData(event.currentTarget);
    form.set("adicionales_configurados", String(additionalTouched));
    form.set("usar_promocion", usePromotion && Boolean(selectedPrice?.promotionalPrice) ? "on" : "off");
    if (!hasSignature || !String(form.get("firma_ingreso_url") ?? "").trim()) {
      setPending(false);
      return setMessage(clientSigning ? "El cliente debe firmar antes de confirmar el ingreso." : "Agrega la firma de ingreso antes de guardar la hoja.");
    }
    [...conditions, ...parasites].forEach((value) => { if (selected.includes(value)) form.set(value === "Piel irritada / enrojecida" ? "piel_irritada" : value.toLowerCase().replaceAll(" ", "_"), "on"); });
    additionalIds.forEach((id) => form.append("adicional_id", String(id)));
    let result;
    try {
      const intakePaths = await uploadServicePhotos(form.getAll("fotos_ingreso").filter((value): value is File => value instanceof File && value.size > 0), appointmentId, "ingreso");
      form.delete("fotos_ingreso");
      intakePaths.forEach((path) => form.append("foto_ingreso_path", path));
      result = await saveHoja(form);
    } catch (error) {
      setPending(false);
      return setMessage(error instanceof Error ? error.message : "No se pudieron subir las fotos.");
    }
    setPending(false);
    if (hasActionError(result)) return setMessage(result.error);
    onSaved(result);
    onRefresh();
  }

  async function remove() {
    if (!record || !window.confirm("¿Deseas desactivar esta hoja de servicio?")) return;
    const form = new FormData(); form.set("registro_id", String(record.id));
    setPending(true); const result = await deleteHoja(form); setPending(false);
    if (result.error) return setMessage(result.error); onRefresh();
  }

  return <form className="mt-4 grid gap-4 border-t border-slate-200 pt-4" onSubmit={submit}>
    <input name="cita_id" type="hidden" value={appointmentId} readOnly /><input name="registro_id" type="hidden" value={record?.id ?? ""} readOnly />
    <div inert={clientSigning || undefined} className={clientSigning ? "pointer-events-none select-none opacity-60" : undefined}>
      <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-medium text-slate-700">Servicio<select name="servicio_id" value={serviceId} onChange={(event) => setServiceId(event.target.value)} className="focus-ring rounded-lg border border-slate-300 px-3 py-2">{primaryServices.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">Groomer<select name="peluquero_id" defaultValue={record?.groomerId ?? appointment.groomerId} className="focus-ring rounded-lg border border-slate-300 px-3 py-2">{data.users.filter((user) => user.role === "groomer").map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">{pet.species === "gato" ? "Tipo de pelo" : "Tamaño"}<select name="tamano_id" defaultValue={data.sizes?.find((size) => size.id === record?.sizeId)?.id ?? data.sizes?.find((size) => size.species === pet.species && size.name.toLowerCase().includes(pet.size.replace("_", " ").slice(0, 4)))?.id ?? data.sizes?.find((size) => size.species === pet.species)?.id} className="focus-ring rounded-lg border border-slate-300 px-3 py-2">{data.sizes?.filter((size) => size.species === pet.species).map((size) => <option key={size.id} value={size.id}>{size.name}</option>)}</select></label>
        {selectedPrice?.promotionalPrice && <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700"><input name="usar_promocion" type="checkbox" checked={usePromotion} onChange={(event) => setUsePromotion(event.target.checked)} /> Aplicar precio promocional (Q {Number(selectedPrice.promotionalPrice).toFixed(2)})</label>}
      </div>
      <fieldset className="grid gap-2"><legend className="text-sm font-semibold text-ink">Condiciones visibles</legend><div className="grid gap-2 sm:grid-cols-2">{conditions.map((label) => <label key={label} className="flex gap-2 text-sm text-slate-700"><input name={label.toLowerCase().replaceAll(" ", "_")} type="checkbox" checked={selected.includes(label)} onChange={() => toggle(label)} />{label}</label>)}</div></fieldset>
      <fieldset className="grid gap-2"><legend className="text-sm font-semibold text-ink">Parásitos visibles</legend><div className="grid gap-2 sm:grid-cols-3">{parasites.map((label) => <label key={label} className="flex gap-2 text-sm text-slate-700"><input name={label.toLowerCase()} type="checkbox" checked={selected.includes(label)} onChange={() => toggle(label)} />{label}</label>)}</div></fieldset>
      {additionalServices.length > 0 && <fieldset className="grid gap-2"><legend className="text-sm font-semibold text-ink">Servicios adicionales</legend><div className="grid gap-2 sm:grid-cols-2">{additionalServices.map((service) => <label key={service.id} className="flex gap-2 text-sm text-slate-700"><input name="adicional_id" type="checkbox" checked={additionalIds.includes(service.id)} onChange={() => toggleAdditional(service.id)} value={service.id} />{service.name}</label>)}</div></fieldset>}
      <label className="grid gap-1 text-sm font-medium text-slate-700">Observaciones de ingreso<textarea name="observaciones_ingreso" defaultValue={appointment.notes} className="focus-ring min-h-20 rounded-lg border border-slate-300 px-3 py-2" /></label>
      <PhotoPreviews label="Fotos de ingreso" urls={record?.intakePhotoUrls ?? []} loading={photosLoading} />
      <label className="grid gap-1 text-sm font-medium text-slate-700">Agregar fotos de ingreso<input name="fotos_ingreso" type="file" accept="image/*" capture="environment" multiple className="focus-ring rounded-lg border border-slate-300 px-3 py-2" /></label>
      </div>
    </div>
    <div className={clientSigning ? "rounded-lg border border-amber-300 bg-amber-50 p-4" : undefined}><SignaturePad name="firma_ingreso_url" label={clientSigning ? "Firma del cliente para confirmar ingreso" : "Firma de ingreso"} defaultValue={record?.intakeSignatureImageUrl} onValidityChange={setHasSignature} required />{clientSigning && <p className="mt-2 text-sm font-semibold text-amber-900" role="status">El formulario está bloqueado. El cliente solo puede firmar y confirmar el ingreso.</p>}</div>
    {message && <p className="text-sm text-rose-700" role="alert">{message}</p>}
    <div className="flex flex-wrap gap-2">{!clientSigning && <button type="button" disabled={pending} onClick={() => { setClientSigning(true); setMessage(""); }} className="focus-ring rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">Solicitar firma cliente</button>}<button disabled={pending || !hasSignature} className="focus-ring inline-flex items-center gap-2 rounded-lg bg-jade px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-300" aria-busy={pending}>{pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}{clientSigning ? "Confirmar ingreso" : record ? "Guardar cambios" : "Crear y guardar hoja"}</button>{!clientSigning && <button type="button" disabled={pending} onClick={onClose} className="focus-ring rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cerrar hoja</button>}{canDelete && record && !clientSigning && <button type="button" disabled={pending} onClick={remove} className="focus-ring inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700"><Trash2 className="h-4 w-4" />{pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}Desactivar</button>}</div>
  </form>;
}
