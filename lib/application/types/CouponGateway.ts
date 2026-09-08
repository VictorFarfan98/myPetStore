import type { Coupon } from "./Coupon";

export type CouponGateway = {
  listByClient(clientId: number): Promise<Coupon[]>;
  getName(couponId: string): Promise<string | null>;
};
