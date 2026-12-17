"use server";

import { revalidatePath } from "next/cache";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { mascotasBuscarListar } from "@/lib/rpc/mascotas";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { appointmentGateway } from "@/lib/infrastructure/appointments";
import type { ClienteRow } from "@/lib/infrastructure/rpc/types";

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function id(formData: FormData, name: string) {
  const value = Number(formData.get(name));
  return Number.isInteger(value) && value > 0 ? value : null;
}

function dateTime(formData: FormData) {
  const date = text(formData, "fecha");
  const time = text(formData, "hora");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new Error("La fecha y hora de la cita no son válidas.");
  return `${date}T${time}:00-06:00`;
}

function source(formData: FormData) {
  const value = text(formData, "origen");
  if (!["whatsapp", "telefono", "presencial", "google", "pauta_whatsapp", "pauta_instagram", "servicio_domicilio"].includes(value)) throw new Error("El origen de la cita no es válido.");
  return value;
}

function params(formData: FormData) {
  const petId = id(formData, "mascota_id");
  const branchId = id(formData, "sucursal_id");
  const groomerId = id(formData, "peluquero_id");
  const serviceId = id(formData, "servicio_id");
  if (!petId || !branchId || !groomerId || !serviceId) throw new Error("Completa sucursal, mascota, groomer y servicio.");
  return { petId, branchId, groomerId, serviceId, start: dateTime(formData), source: source(formData) };
}

function code(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined;
}

function errorMessage(errorCode?: string) {
  if (errorCode === "PV001") return "Los datos de la cita no son válidos.";
  if (errorCode === "PN001") return "No existe la configuración de precio y duración para este servicio.";
  return "No se pudo guardar la cita.";
}

export async function createCita(formData: FormData) {
  try {
    await appointmentGateway.create(params(formData));
    revalidatePath("/agenda");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(code(error)) };
  }
}

export async function updateCita(formData: FormData) {
  const citaId = id(formData, "id");
  if (!citaId) return { error: "La cita seleccionada no es válida." };
  try {
    const base = params(formData);
    const end = text(formData, "fin_programado");
    const status = text(formData, "estado");
    if (!end || Number.isNaN(Date.parse(end)) || !["programada", "atendida", "cancelada", "no_asistio"].includes(status)) throw new Error("Los datos de actualización de la cita no son válidos.");
    await appointmentGateway.update({ p_id: citaId, p_sucursal_id: base.branchId, p_mascota_id: base.petId, p_peluquero_id: base.groomerId, p_servicio_id: base.serviceId, p_inicio_programado: base.start, p_fin_programado: end, p_estado: status, p_origen: base.source, p_activo: true });
    revalidatePath("/agenda");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(code(error)) };
  }
}

export async function deleteCita(formData: FormData) {
  const citaId = id(formData, "id");
  if (!citaId) return { error: "La cita seleccionada no es válida." };
  try {
    await appointmentGateway.remove(citaId);
    revalidatePath("/agenda");
    return { ok: true };
  } catch {
    return { error: "No se pudo desactivar la cita." };
  }
}

export async function cancelCita(formData: FormData) {
  const citaId = id(formData, "cita_id");
  const reason = formData.get("motivo");
  if (!citaId) return { error: "La cita seleccionada no es válida." };
  if (typeof reason !== "string" || !reason.trim()) return { error: "Escribe un motivo para cancelar la cita." };
  try {
    await appointmentGateway.cancel(citaId, reason.trim());
    revalidatePath("/agenda");
    revalidatePath("/hojas");
    return { ok: true };
  } catch (error) {
    const errorCode = code(error);
    if (errorCode === "PA001") return { error: "No tienes permiso para cancelar esta cita." };
    if (errorCode === "PN001") return { error: "La cita no existe." };
    if (errorCode === "PV001") return { error: "Escribe un motivo para cancelar la cita." };
    console.error("Appointment cancellation failed.", error);
    return { error: "No se pudo cancelar la cita." };
  }
}

export async function searchCitaMascotas(query: string) {
  const normalizedQuery = query.trim().slice(0, 100);
  if (normalizedQuery.length < 2) return { pets: [], customers: [] };

  try {
    const pets = unwrapRpcResult(await mascotasBuscarListar(normalizedQuery, 20, 0)).datos.filter((pet) => pet.activo);
    if (!pets.length) return { pets: [], customers: [] };

    const supabase = await createUserSupabaseClient();
    const customerIds = [...new Set(pets.map((pet) => pet.cliente_id))];
    const result = await supabase
      .from("clientes")
      .select("id, nombre, telefono, email, whatsapp_opt_in, sms_opt_in, notas, activo")
      .in("id", customerIds)
      .eq("activo", true);
    if (result.error) return { pets: [], customers: [], error: "No se pudieron buscar las mascotas." };

    const customers = result.data as ClienteRow[];
    const visibleCustomerIds = new Set(customers.map((customer) => customer.id));
    return { pets: pets.filter((pet) => visibleCustomerIds.has(pet.cliente_id)), customers };
  } catch {
    return { pets: [], customers: [], error: "No se pudieron buscar las mascotas." };
  }
}
