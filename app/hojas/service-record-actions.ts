"use server";

import { revalidatePath } from "next/cache";
import { saveServiceRecord } from "./_lib/service-records";
import { serviceRecordGateway } from "@/lib/infrastructure/service-records";
import { registrosServicioFotosListar } from "@/lib/rpc/registros_servicio";
import { createUserSupabaseClient } from "@/lib/supabase/server";

function id(formData: FormData, name: string) {
  const value = Number(formData.get(name));
  return Number.isInteger(value) && value > 0 ? value : null;
}

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function photoPaths(formData: FormData, field: "foto_ingreso_path" | "foto_egreso_path", appointmentId: number) {
  const moment = field === "foto_ingreso_path" ? "ingreso" : "egreso";
  const prefix = `services/${appointmentId}/${moment}/`;
  const paths = formData.getAll(field).map((value) => String(value).trim());
  if (paths.some((path) => !path.startsWith(prefix) || path.length === prefix.length)) throw new Error("Las rutas de las fotos no son válidas.");
  return paths;
}

function values(formData: FormData) {
  const appointmentId = id(formData, "cita_id");
  const recordId = id(formData, "registro_id");
  const serviceId = id(formData, "servicio_id");
  const groomerId = id(formData, "peluquero_id");
  const sizeId = id(formData, "tamano_id");
  const intakeSignature = text(formData, "firma_ingreso_url");
  const couponId = text(formData, "cupon_id") || null;
  const discount = Number(text(formData, "descuento_cupon") || "0");
  const additionalServices = formData.getAll("adicional_id")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0)
    .map((serviceId) => ({ serviceId, quantity: 1 }));
  if ((!appointmentId && !recordId) || !serviceId || !groomerId || !sizeId || !intakeSignature) throw new Error("Completa servicio, groomer, tamaño y firma de ingreso.");
  const flag = (name: string) => formData.get(name) === "on";
  return {
    appointmentId,
    recordId,
    serviceId,
    groomerId,
    sizeId,
    couponId,
    discount: Number.isFinite(discount) && discount >= 0 ? discount.toFixed(2) : "0",
    intakeSignature,
    completionSignature: text(formData, "firma_entrega_url") || null,
    notes: text(formData, "notas_servicio") || null,
    intakeNotes: text(formData, "observaciones_ingreso") || null,
    conditions: {
      visibleWounds: flag("heridas_visibles"), scratches: flag("raspones"), irritatedSkin: flag("piel_irritada"),
      scabs: flag("costras"), inflammation: flag("inflamacion"), limping: flag("cojera"), painOnTouch: flag("dolor_al_tocar"),
      fleas: flag("pulgas"), ticks: flag("garrapatas"), lice: flag("piojos")
    },
    additionalServices,
    additionalServicesConfigured: formData.get("adicionales_configurados") === "true",
    usePromotion: formData.get("usar_promocion") === "on"
  };
}

function code(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined;
}

function errorMessage(errorCode?: string) {
  if (errorCode === "PA001") return "No tienes permiso para editar esta hoja.";
  if (errorCode === "PN001") return "La hoja o la cita no existe.";
  if (errorCode === "PC001") return "La cita ya tiene una hoja de servicio.";
  return "No se pudo guardar la hoja de servicio.";
}

export async function saveHoja(formData: FormData) {
  try {
    const input = values(formData);
    const appointmentId = input.appointmentId ?? input.recordId!;
    const result = await saveServiceRecord({
      ...input,
      intakePhotoPaths: photoPaths(formData, "foto_ingreso_path", appointmentId),
      completionPhotoPaths: photoPaths(formData, "foto_egreso_path", appointmentId)
    }, serviceRecordGateway);
    revalidatePath("/hojas");
    revalidatePath("/agenda");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof Error && !code(error)) return { error: error.message };
    return { error: errorMessage(code(error)) };
  }
}

export async function deleteHoja(formData: FormData) {
  const recordId = id(formData, "registro_id");
  if (!recordId) return { error: "La hoja seleccionada no es válida." };
  try {
    await serviceRecordGateway.remove(recordId);
    revalidatePath("/hojas");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(code(error)) };
  }
}

export async function loadHojaPhotos(recordId: number) {
  if (!Number.isInteger(recordId) || recordId <= 0) return { photos: [], error: "La hoja seleccionada no es válida." };

  try {
    const result = await registrosServicioFotosListar(recordId);
    if (result.error || !result.data) return { photos: [], error: "No se pudieron cargar las fotos." };
    const supabase = await createUserSupabaseClient();
    const photos = await Promise.all(result.data.map(async (photo) => {
      const { data, error } = await supabase.storage.from("petstore").createSignedUrl(photo.ruta_storage, 3600);
      return error ? null : { moment: photo.momento, url: data.signedUrl };
    }));
    return { photos: photos.filter((photo): photo is { moment: "ingreso" | "egreso"; url: string } => Boolean(photo)) };
  } catch (error) {
    console.error("No se pudieron cargar las fotos de la hoja.", error);
    return { photos: [], error: "No se pudieron cargar las fotos." };
  }
}
