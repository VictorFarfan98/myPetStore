"use server";

import { revalidatePath } from "next/cache";
import { clientesActualizar, clientesBuscarListar, clientesEliminar, clientesFidelidadActualizar, clientesFidelidadReconciliar, clientesInsertar, clientesListar, clientesProgresoFidelidadListar } from "@/lib/rpc/clientes";
import { unwrapRpcResult } from "@/lib/rpc/core";
import type { ClientesData } from "@/lib/domain/types";
import type { ClienteFidelidadReconciliacionRow, ClienteProgresoFidelidadRow } from "@/lib/infrastructure/rpc/types";
import { toE164 } from "@/lib/phone";
import { createUserSupabaseClient } from "@/lib/supabase/server";

export async function getClientes(page = 1, pageSize = 20, query = ""): Promise<ClientesData> {
  const offset = (page - 1) * pageSize;
  const normalizedQuery = query.trim().slice(0, 100);
  const clientesResult = await (normalizedQuery ? clientesBuscarListar(normalizedQuery, pageSize, offset) : clientesListar(pageSize, offset));
  const clientes = unwrapRpcResult(clientesResult).datos;
  const customerIds = clientes.map((cliente) => cliente.id);
  const progresoResult = customerIds.length ? await clientesProgresoFidelidadListar(customerIds) : { data: [], error: null };
  const supabase = await createUserSupabaseClient();
  const mascotasResult = customerIds.length
    ? await supabase.from("mascotas").select("id, cliente_id, nombre, raza").in("cliente_id", customerIds).eq("activo", true)
    : { data: [], error: null };
  if (mascotasResult.error) throw new Error("No se pudieron cargar las mascotas de los clientes.");
  const progreso = new Map<number, ClienteProgresoFidelidadRow[]>();
  unwrapRpcResult(progresoResult).forEach((row) => {
    const rows = progreso.get(row.cliente_id) ?? [];
    rows.push(row);
    progreso.set(row.cliente_id, rows);
  });

  return {
    customers: clientes.filter((cliente) => cliente.activo).map((cliente) => {
      const loyalty = progreso.get(cliente.id) ?? [];
      return {
        id: cliente.id,
        name: cliente.nombre,
        phone: cliente.telefono,
        email: cliente.email?.trim() ?? "",
        whatsappOptIn: cliente.whatsapp_opt_in,
        smsOptIn: cliente.sms_opt_in,
        notes: cliente.notas?.trim() ?? "",
        loyaltyProgress: loyalty.map((item) => ({
          serviceId: item.servicio_id,
          serviceName: item.servicio_nombre,
          completed: item.completados,
          required: item.requeridos
        }))
      };
    }),
    pets: (mascotasResult.data ?? []).map((mascota) => ({
      id: mascota.id,
      customerId: mascota.cliente_id,
      name: mascota.nombre,
      breed: String(mascota.raza ?? "").trim()
    })),
    total: unwrapRpcResult(clientesResult).total,
    pageSize
  };
}

export async function searchClientes(query: string) {
  const normalizedQuery = query.trim().slice(0, 100);
  if (normalizedQuery.length < 2) return { customers: [] };
  const result = await clientesBuscarListar(normalizedQuery, 20, 0);
  if (result.error) return { error: "No se pudieron buscar clientes." };
  return { customers: (result.data?.datos ?? []).map((customer) => ({ id: customer.id, name: customer.nombre, phone: customer.telefono })) };
}

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function active(formData: FormData) {
  return formData.get("activo") !== "false";
}

function validate(formData: FormData) {
  const nombre = text(formData, "nombre");
  if (!nombre) throw new Error("El nombre del cliente es obligatorio.");
  const email = text(formData, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("El correo electrónico no es válido.");

  return {
    p_nombre: nombre,
    p_telefono: toE164(text(formData, "telefono")),
    p_email: email.toLowerCase() || null,
    p_whatsapp_opt_in: formData.get("whatsapp_opt_in") === "on",
    p_sms_opt_in: formData.get("sms_opt_in") === "on",
    p_notas: text(formData, "notas") || null,
    p_activo: active(formData)
  };
}

function errorMessage(error: { code?: string }) {
  if (error.code === "PC001") return "Ya existe un cliente con esos datos.";
  if (error.code === "PV001") return "Los datos del cliente no son válidos.";
  return "No se pudo guardar el cliente.";
}

export async function createCliente(formData: FormData) {
  try {
    const result = await clientesInsertar(validate(formData));
    if (result.error) return { error: errorMessage(result.error) };
    revalidatePath("/clientes");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo crear el cliente." };
  }
}

export async function updateCliente(formData: FormData) {
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id < 1) return { error: "El cliente seleccionado no es válido." };

  try {
    const result = await clientesActualizar({ p_id: id, ...validate(formData) });
    if (result.error) return { error: errorMessage(result.error) };
    revalidatePath("/clientes");
    return { ok: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo actualizar el cliente." };
  }
}

export async function deleteCliente(formData: FormData) {
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id < 1) return { error: "El cliente seleccionado no es válido." };

  const result = await clientesEliminar(id);
  if (result.error) return { error: "No se pudo desactivar el cliente." };
  revalidatePath("/clientes");
  return { ok: true };
}

export async function updateClienteFidelidad(formData: FormData) {
  const clienteId = Number(formData.get("cliente_id"));
  const servicioId = Number(formData.get("servicio_id"));
  const completados = Number(formData.get("completados"));
  const motivo = text(formData, "motivo");
  if (!Number.isInteger(clienteId) || clienteId < 1 || !Number.isInteger(servicioId) || servicioId < 1 || !Number.isInteger(completados) || completados < 0 || !motivo) {
    return { error: "Ingresa un cliente, progreso y motivo válidos." };
  }

  const result = await clientesFidelidadActualizar(clienteId, servicioId, completados, motivo);
  if (result.error) {
    if (result.error.code === "PV001") return { error: "El progreso o motivo no son válidos." };
    if (result.error.code === "PN001") return { error: "El cliente no existe." };
    return { error: "No se pudo actualizar la fidelidad." };
  }

  revalidatePath("/clientes");
  return { ok: true };
}

export async function reconcileClientesFidelidad(): Promise<{ mismatches?: ClienteFidelidadReconciliacionRow[]; error?: string }> {
  const result = await clientesFidelidadReconciliar();
  if (result.error) return { error: "No se pudo revisar la fidelidad." };
  return { mismatches: unwrapRpcResult(result) };
}
