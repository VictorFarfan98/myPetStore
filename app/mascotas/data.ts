import "server-only";

import { unwrapRpcResult } from "@/lib/rpc/core";
import { mascotasBuscarListar, mascotasListar } from "@/lib/rpc/mascotas";
import { tamanosListar } from "@/lib/rpc/tamanos";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { mapCustomer, mapPet } from "@/lib/app-data-mappers";
import type { MascotasPageData, PetSizeOption } from "@/lib/domain/types";

export async function getMascotasPageData(page = 1, pageSize = 20, query = ""): Promise<MascotasPageData> {
  const normalizedQuery = query.trim().slice(0, 100);
  const [petsResult, sizesResult] = await Promise.all([
    normalizedQuery ? mascotasBuscarListar(normalizedQuery, pageSize, (page - 1) * pageSize) : mascotasListar(pageSize, (page - 1) * pageSize),
    tamanosListar(null, 0)
  ]);
  const pets = unwrapRpcResult(petsResult);
  const sizes = unwrapRpcResult(sizesResult).datos;
  const displayedCustomerIds = [...new Set(pets.datos.map((pet) => pet.cliente_id))];
  const supabase = await createUserSupabaseClient();
  const displayedCustomers = displayedCustomerIds.length
    ? await supabase.from("clientes").select("id, nombre, telefono, email, whatsapp_opt_in, sms_opt_in, notas, activo").in("id", displayedCustomerIds).eq("activo", true)
    : { data: [], error: null };
  if (displayedCustomers.error) throw new Error("No se pudieron cargar los clientes de las mascotas.");
  const customerById = new Map((displayedCustomers.data ?? []).map((customer) => [customer.id, customer]));
  const sizeById = new Map(sizes.map((size) => [size.id, size.nombre]));

  return {
    pets: pets.datos.filter((pet) => pet.activo).map((pet) => mapPet(pet, sizeById)),
    customers: [...customerById.values()].filter((customer) => customer.activo).map(mapCustomer),
    sizes: sizes.filter((size) => size.activo).map((size): PetSizeOption => ({ id: size.id, name: size.nombre, species: size.especie })),
    total: pets.total,
    pageSize
  };
}
