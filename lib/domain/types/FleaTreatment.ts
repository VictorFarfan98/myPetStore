import type { FleaTreatmentHistoryItem } from "./FleaTreatmentHistoryItem";

export type FleaTreatment = FleaTreatmentHistoryItem & {
  recordId: number;
  price: number;
};
