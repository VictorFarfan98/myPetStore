"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import type { AppData, GroomingRecord } from "@/lib/domain/types";
import type { Coupon } from "@/lib/application/types";
import { uploadServicePhotos } from "@/lib/infrastructure/storage";
import { applyCoupon, listClientCoupons } from "../actions";
import { saveHoja } from "../service-record-actions";
import { PhotoPreviews } from "./photo-previews";
import { SignaturePad } from "./signature-pad";

function hasActionError(result: unknown): result is { error: string } {
  return typeof result === "object" && result !== null && "error" in result && typeof result.error === "string";
}

export function CompletionForm({ data, appointmentId, record, photosLoading, onClose, onSaved, onRefresh }: { data: AppData; appointmentId: number; record: GroomingRecord; photosLoading?: boolean; onClose: () => void; onSaved: (result: { completed?: boolean; recordId?: number; groomerId?: number }) => void; onRefresh: () => void }) {
  const appointment = data.appointments.find((item) => item.id === appointmentId)!;
  const pet = data.pets.find((item) => item.id === appointment.petId)!;
  const [message, setMessage] = useState("");
  const [couponId, setCouponId] = useState(record.couponId ?? "");
  const [discount, setDiscount] = useState(record.discountAmount ?? "0.00");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [pending, setPending] = useState(false);
  const [clientSigning, setClientSigning] = useState(false);
  const [hasSignature, setHasSignature] = useState(Boolean(record.completionSignatureImageUrl));
  const serviceId = record.serviceId ?? appointment.serviceIds[0];
  const additionalIds = record.additionalServiceIds ?? [];
  const usePromotion = Boolean(record.usesPromotion);
  const additionalServices = data.services.filter((service) => service.additional && service.active && service.price);
  const selectedPrice = data.serviceDurations?.find((item) => item.serviceId === serviceId && item.species === pet.species && item.size === pet.size);
  const subtotal = Number(usePromotion && selectedPrice?.promotionalPrice ? selectedPrice.promotionalPrice : selectedPrice?.price ?? 0)
    + additionalServices.filter((service) => additionalIds.includes(service.id)).reduce((sum, service) => sum + Number(service.price), 0);
  const loadCoupons = useCallback(async () => {
    setLoadingCoupons(true); setMessage(""); setCoupons([]);
    const form = new FormData(); form.set("cliente_id", String(pet.customerId)); form.set("servicio_id", String(serviceId));
    const result = await listClientCoupons(form);
    setLoadingCoupons(false);
    if (result.error) return setMessage(result.error);
    setCoupons(result.coupons ?? []);
  }, [pet.customerId, serviceId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void loadCoupons(), 0);
    return () => window.clearTimeout(timer);
  }, [loadCoupons]);

  async function selectCoupon(id: string) {
    setCouponId(id); setDiscount("0.00");
    if (!id) return;
    setLoadingCoupons(true); setMessage("");
    const form = new FormData(); form.set("cliente_id", String(pet.customerId)); form.set("servicio_id", String(serviceId)); form.set("monto_base", String(subtotal)); form.set("cupon_id", id);
    const result = await applyCoupon(form);
    setLoadingCoupons(false);
    if (hasActionError(result)) return setMessage(result.error);
    setCouponId(result.couponId ?? id); setDiscount(result.discount ?? "0.00");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setMessage("");
    const form = new FormData(event.currentTarget);
    form.set("cupon_id", couponId);
    form.set("descuento_cupon", discount);
    form.set("adicionales_configurados", "false");
    form.set("usar_promocion", usePromotion ? "on" : "off");
    if (clientSigning && (!hasSignature || !String(form.get("firma_entrega_url") ?? "").trim())) {
      setPending(false);
      return setMessage("El cliente debe firmar antes de confirmar la entrega.");
    }
    let result;
    try {
      const completionPaths = await uploadServicePhotos(form.getAll("fotos_egreso").filter((value): value is File => value instanceof File && value.size > 0), appointmentId, "egreso");
      form.delete("fotos_egreso");
      completionPaths.forEach((path) => form.append("foto_egreso_path", path));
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

  const fields = [...(record.conditions ?? []), ...(record.parasites ?? [])];
  return <form className="mt-4 grid gap-4 border-t border-slate-200 pt-4" onSubmit={submit}>
    <input name="cita_id" type="hidden" value={appointmentId} readOnly /><input name="registro_id" type="hidden" value={record.id} readOnly /><input name="servicio_id" type="hidden" value={serviceId} readOnly /><input name="peluquero_id" type="hidden" value={record.groomerId ?? appointment.groomerId} readOnly /><input name="tamano_id" type="hidden" value={record.sizeId ?? ""} readOnly /><input name="firma_ingreso_url" type="hidden" value={record.intakeSignatureImageUrl ?? ""} readOnly /><input name="observaciones_ingreso" type="hidden" value={appointment.notes} readOnly />
    {fields.map((value) => <input key={value} name={value === "Piel irritada / enrojecida" ? "piel_irritada" : value.toLowerCase().replaceAll(" ", "_")} type="hidden" value="on" readOnly />)}
    <div inert={clientSigning || undefined} className={clientSigning ? "pointer-events-none select-none opacity-60" : undefined}>
      <div className="grid gap-4">
      <div className="rounded-lg border border-violet-200 bg-violet-50 p-4"><div className="flex flex-wrap items-end gap-3"><button type="button" disabled={loadingCoupons} onClick={loadCoupons} className="focus-ring inline-flex items-center gap-2 rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-semibold text-violet-800">{loadingCoupons && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{loadingCoupons ? "Consultando..." : "Actualizar cupones"}</button><label className="grid min-w-56 flex-1 gap-1 text-sm font-medium text-slate-700">Cupón<select value={couponId} disabled={loadingCoupons || coupons.length === 0} onChange={(event) => void selectCoupon(event.target.value)} className="focus-ring rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">{loadingCoupons ? "Consultando cupones..." : coupons.length ? "Selecciona un cupón" : "No hay cupones disponibles"}</option>{coupons.map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.name} · {coupon.type === "porcentaje" ? `${coupon.value}%` : `GTQ ${coupon.value}`}</option>)}</select></label><label className="grid gap-1 text-sm font-medium text-slate-700">Descuento aplicado<input type="number" value={discount} readOnly className="rounded-lg border border-slate-300 bg-white px-3 py-2" /></label></div>{coupons.length === 0 && !loadingCoupons && <p className="mt-2 text-sm text-violet-800" role="status">El cliente no tiene cupones disponibles para este servicio.</p>}{couponId && <p className="mt-2 text-xs text-violet-800">Cupón aplicado a esta hoja.</p>}</div>
      <PhotoPreviews label="Fotos de egreso" urls={record.completionPhotoUrls} loading={photosLoading} />
      <label className="grid gap-1 text-sm font-medium text-slate-700">Notas del servicio<textarea name="notas_servicio" defaultValue={record.groomerNotes} className="focus-ring min-h-20 rounded-lg border border-slate-300 px-3 py-2" /></label>
      <label className="grid gap-1 text-sm font-medium text-slate-700">Agregar fotos de egreso<input name="fotos_egreso" type="file" accept="image/*" capture="environment" multiple className="focus-ring rounded-lg border border-slate-300 px-3 py-2" /></label>
      </div>
    </div>
    <div className={clientSigning ? "rounded-lg border border-amber-300 bg-amber-50 p-4" : undefined}><SignaturePad name="firma_entrega_url" label={clientSigning ? "Firma del cliente para confirmar entrega" : "Firma de entrega"} defaultValue={record.completionSignatureImageUrl} onValidityChange={setHasSignature} required={clientSigning} />{clientSigning && <p className="mt-2 text-sm font-semibold text-amber-900" role="status">El formulario está bloqueado. El cliente solo puede firmar y confirmar la entrega.</p>}</div>
    {message && <p className="text-sm text-rose-700" role="alert">{message}</p>}
    <div className="flex flex-wrap gap-2">{!clientSigning && <button type="button" disabled={pending} onClick={() => { setClientSigning(true); setMessage(""); }} className="focus-ring rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">Solicitar firma cliente</button>}<button disabled={pending || (clientSigning && !hasSignature)} className="focus-ring inline-flex items-center gap-2 rounded-lg bg-jade px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-300" aria-busy={pending}>{pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}{clientSigning ? "Confirmar entrega" : "Guardar cambios"}</button>{!clientSigning && <button type="button" disabled={pending} onClick={onClose} className="focus-ring rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cerrar</button>}</div>
  </form>;
}
