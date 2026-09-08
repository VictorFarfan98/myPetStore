import { todayInGuatemala } from "@/lib/domain/date-time";
import type { ApplyCouponInput, Coupon, CouponGateway } from "@/lib/application/types";

function available(coupon: Coupon, serviceId: number, today: string) {
  return (coupon.serviceId === null || coupon.serviceId === serviceId)
    && coupon.active
    && (!coupon.singleUse || coupon.redeemedAt === null)
    && (coupon.expirationDate === null || coupon.expirationDate >= today);
}

export async function listAvailableCoupons(clientId: number, serviceId: number, gateway: CouponGateway) {
  const coupons = await gateway.listByClient(clientId);
  return coupons.filter((coupon) => available(coupon, serviceId, todayInGuatemala()));
}

export async function applyCoupon(input: ApplyCouponInput, gateway: CouponGateway) {
  const coupon = (await gateway.listByClient(input.clientId)).find((item) =>
    (!input.couponId || item.id === input.couponId) && available(item, input.serviceId, todayInGuatemala())
  );
  if (!coupon) throw new Error("El cliente no tiene un cupón válido para este servicio.");

  const baseCents = Math.round(input.baseAmount * 100);
  const value = Number(coupon.value);
  const discountCents = coupon.type === "porcentaje"
    ? Math.round(baseCents * value / 100)
    : Math.round(value * 100);
  return { couponId: coupon.id, discount: (Math.min(baseCents, discountCents) / 100).toFixed(2) };
}

export function couponName(couponId: string, gateway: CouponGateway) {
  return gateway.getName(couponId);
}
