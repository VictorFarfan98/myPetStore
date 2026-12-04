import { cuponesListarPorCliente, cuponesObtenerPorId } from "@/lib/rpc/cupones";
import { unwrapRpcResult } from "@/lib/rpc/core";
import type { CuponRow } from "@/lib/infrastructure/rpc/types";
import type { Coupon, CouponGateway } from "@/lib/application/types";

function mapCoupon(coupon: CuponRow): Coupon {
  return {
    id: String(coupon.id),
    name: coupon.nombre,
    serviceId: coupon.servicio_id,
    type: coupon.tipo_descuento,
    value: coupon.valor,
    expirationDate: coupon.fecha_expiracion,
    redeemedAt: coupon.canjeado_en,
    active: coupon.activo,
    singleUse: coupon.uso_unico
  };
}

export const couponGateway: CouponGateway = {
  async listByClient(clientId) {
    return unwrapRpcResult(await cuponesListarPorCliente(clientId)).map(mapCoupon);
  },
  async getName(couponId) {
    return unwrapRpcResult(await cuponesObtenerPorId(couponId))?.nombre ?? null;
  }
};
