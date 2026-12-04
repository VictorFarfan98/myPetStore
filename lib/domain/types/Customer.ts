import type { LoyaltyProgress } from "./LoyaltyProgress";

export type Customer = {
  id: number;
  name: string;
  phone: string;
  email: string;
  whatsappOptIn: boolean;
  smsOptIn?: boolean;
  notes: string;
  loyaltyProgress?: LoyaltyProgress[];
};
