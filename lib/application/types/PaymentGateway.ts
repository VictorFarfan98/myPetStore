import type { Payment } from "./Payment";

export type PaymentGateway = {
  getServiceRecordTotal(recordId: number): Promise<string | null>;
  replace(recordId: number, payments: Payment[]): Promise<void>;
};
