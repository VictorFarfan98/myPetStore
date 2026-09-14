import { citasActualizar, citasCancelar, citasEliminar, citasInsertar } from "@/lib/rpc/citas";
import { unwrapRpcResult } from "@/lib/rpc/core";
import type { CitaUpdateParams } from "@/lib/infrastructure/rpc/types";
import type { CreateAppointmentInput } from "@/lib/application/types";

export const appointmentGateway = {
  async create(input: CreateAppointmentInput) {
    unwrapRpcResult(await citasInsertar({
      p_sucursal_id: input.branchId,
      p_mascota_id: input.petId,
      p_peluquero_id: input.groomerId,
      p_servicio_id: input.serviceId,
      p_inicio_programado: input.start,
      p_origen: input.source
    }));
  },
  async update(params: CitaUpdateParams) {
    unwrapRpcResult(await citasActualizar(params));
  },
  async remove(id: number) {
    unwrapRpcResult(await citasEliminar(id));
  },
  async cancel(id: number, reason: string) {
    unwrapRpcResult(await citasCancelar({ p_cita_id: id, p_motivo: reason }));
  }
};
