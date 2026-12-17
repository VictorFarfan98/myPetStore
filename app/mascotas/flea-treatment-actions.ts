"use server";

import { listFleaTreatmentsByPet } from "@/lib/rpc/antipulgas";

export async function getPetFleaTreatments(petId: number, before?: { appliedAt: string; id: string }) {
  if (!Number.isSafeInteger(petId) || petId < 1) return { error: "La mascota seleccionada no es válida." };
  if (before && (
    typeof before.appliedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(before.appliedAt) ||
    !Number.isFinite(Date.parse(before.appliedAt)) ||
    typeof before.id !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(before.id)
  )) {
    return { error: "No se pudo continuar el historial antipulgas." };
  }

  try {
    return await listFleaTreatmentsByPet(petId, before);
  } catch (error) {
    console.error("Failed to load pet flea treatments", { petId, code: error instanceof Error && "code" in error ? error.code : undefined });
    return { error: "No se pudo cargar el historial antipulgas." };
  }
}
