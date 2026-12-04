import { pagosReemplazarLista } from "@/lib/rpc/pagos";
import { registrosServicioObtenerPorId } from "@/lib/rpc/registros_servicio";
import { unwrapRpcResult } from "@/lib/rpc/core";
import type { PaymentGateway } from "@/lib/application/types";

export const paymentGateway: PaymentGateway = {
  async getServiceRecordTotal(recordId) {
    return unwrapRpcResult(await registrosServicioObtenerPorId(recordId)).monto_final;
  },
  async replace(recordId, payments) {
    unwrapRpcResult(await pagosReemplazarLista({
      p_registro_servicio_id: recordId,
      p_pagos: payments.map(({ methodId, amount }) => ({ metodo_pago_id: methodId, monto: amount })),
      p_motivo: null
    }));
  }
};
