import {
  registrosServicioActualizar,
  registrosServicioAdicionalesReemplazar,
  registrosServicioFotosAgregar,
  registrosServicioObtenerPorId,
  registrosServicioIniciar,
  registrosServicioPromocionAplicar,
  registrosServicioEliminar
} from "@/lib/rpc/registros_servicio";
import { pagosRegistrarCeroAutomatico } from "@/lib/rpc/pagos";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { sendNewServiceCompletedEmail } from "@/lib/email/delivery";
import type { ServiceRecordDetails, ServiceRecordGateway } from "@/lib/application/types";

function flags(details: ServiceRecordDetails) {
  return {
    p_heridas_visibles: details.conditions.visibleWounds,
    p_raspones: details.conditions.scratches,
    p_piel_irritada: details.conditions.irritatedSkin,
    p_costras: details.conditions.scabs,
    p_inflamacion: details.conditions.inflammation,
    p_cojera: details.conditions.limping,
    p_dolor_al_tocar: details.conditions.painOnTouch,
    p_pulgas: details.conditions.fleas,
    p_garrapatas: details.conditions.ticks,
    p_piojos: details.conditions.lice
  };
}

function saved(data: { id: number; monto_final: string | null }) {
  return { id: data.id, finalAmount: data.monto_final };
}

export const serviceRecordGateway: ServiceRecordGateway = {
  async start(input) {
    const data = unwrapRpcResult(await registrosServicioIniciar({
      p_cita_id: input.appointmentId,
      p_servicio_id: input.serviceId,
      p_peluquero_id: input.groomerId,
      p_tamano_id: input.sizeId,
      ...flags(input),
      p_observaciones_ingreso: input.intakeNotes,
      p_firma_ingreso_url: input.intakeSignature,
      p_notas_servicio: input.notes
    }));
    return saved(data);
  },
  async update(input) {
    const data = unwrapRpcResult(await registrosServicioActualizar({
      p_id: input.recordId,
      p_servicio_id: input.serviceId,
      p_peluquero_id: input.groomerId,
      p_tamano_id: input.sizeId,
      p_cupon_id: input.couponId,
      ...flags(input),
      p_observaciones_ingreso: input.intakeNotes,
      p_firma_ingreso_url: input.intakeSignature,
      p_firma_entrega_url: input.completionSignature,
      p_notas_servicio: input.notes,
      p_calificacion_satisfaccion: null,
      p_comentario_satisfaccion: null,
      p_precio_base: null,
      p_descuento_cupon: input.discount,
      p_monto_final: null,
      p_monto_pagado: null,
      p_activo: true
    }));
    return saved(data);
  },
  async replaceAdditionalServices(recordId, services) {
    unwrapRpcResult(await registrosServicioAdicionalesReemplazar({
      p_registro_servicio_id: recordId,
      p_adicionales: services.map(({ serviceId, quantity }) => ({ servicio_id: serviceId, cantidad: quantity }))
    }));
  },
  async applyPromotion(recordId, usePromotion) {
    unwrapRpcResult(await registrosServicioPromocionAplicar(recordId, usePromotion));
  },
  async addPhotos(recordId, intake, completion) {
    unwrapRpcResult(await registrosServicioFotosAgregar({
      p_registro_servicio_id: recordId,
      p_fotos_ingreso: intake,
      p_fotos_egreso: completion
    }));
  },
  async registerZeroPayment(recordId) {
    const result = await pagosRegistrarCeroAutomatico({ p_registro_servicio_id: recordId });
    if (result.error?.message === "PAGO_AUTOMATICO_NO_APLICA") {
      const record = unwrapRpcResult(await registrosServicioObtenerPorId(recordId));
      if (record.estado === "en_progreso" && Number(record.monto_antipulgas) > 0 && Number(record.monto_final) > 0) return;
    }
    unwrapRpcResult(result);
  },
  sendCompletedEmail: sendNewServiceCompletedEmail,
  async remove(recordId) {
    unwrapRpcResult(await registrosServicioEliminar(recordId));
  }
};
