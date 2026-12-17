import "server-only";

import type { FleaTreatment } from "@/lib/domain/types/FleaTreatment";
import type { FleaTreatmentHistoryItem } from "@/lib/domain/types/FleaTreatmentHistoryItem";
import type { FleaTreatmentRow } from "@/lib/infrastructure/rpc/types/FleaTreatmentRow";
import { rpcCall, unwrapRpcResult } from "./core";

function mapTreatment(row: FleaTreatmentRow): FleaTreatmentHistoryItem {
  return {
    id: row.id,
    kind: row.tipo,
    product: row.producto,
    appliedAt: row.aplicada_en,
    nextApplicationDate: row.proxima_aplicacion
  };
}

export async function listFleaTreatmentsByRecord(recordIds: number[]): Promise<FleaTreatment[]> {
  if (!recordIds.length) return [];
  const rows = unwrapRpcResult(await rpcCall<Array<FleaTreatmentRow & { registro_servicio_id: number; precio: number }>>(
    "antipulgas_listar_por_hojas",
    { p_registro_ids: recordIds }
  ));

  return rows.map((row) => ({ ...mapTreatment(row), recordId: row.registro_servicio_id, price: row.precio }));
}

export async function listFleaTreatmentsByPet(petId: number, before?: { appliedAt: string; id: string }) {
  const rows = unwrapRpcResult(await rpcCall<FleaTreatmentRow[]>("antipulgas_listar_por_mascota", {
    p_mascota_id: petId,
    p_antes_de: before?.appliedAt ?? null,
    p_antes_id: before?.id ?? null
  }));
  return { entries: rows.slice(0, 10).map(mapTreatment), hasMore: rows.length > 10 };
}

export function registerFleaTreatment(input: {
  id: string;
  recordId: number;
  petId: number;
  kind: string;
  product: string;
  nextApplicationDate: string;
  price: string;
}) {
  return rpcCall<null>("antipulgas_registrar", {
    p_id: input.id,
    p_registro_servicio_id: input.recordId,
    p_mascota_id: input.petId,
    p_tipo: input.kind,
    p_producto: input.product,
    p_proxima_aplicacion: input.nextApplicationDate,
    p_precio: input.price
  });
}
