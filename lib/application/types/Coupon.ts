export type Coupon = {
  id: string;
  name: string;
  serviceId: number | null;
  type: string;
  value: string;
  expirationDate: string | null;
  redeemedAt: string | null;
  active: boolean;
  singleUse: boolean;
};
