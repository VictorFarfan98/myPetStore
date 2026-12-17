import type { FleaTreatmentHistoryItem } from "@/lib/domain/types/FleaTreatmentHistoryItem";

export type FleaTreatmentRow = {
  id: string;
  tipo: FleaTreatmentHistoryItem["kind"];
  producto: string;
  aplicada_en: string;
  proxima_aplicacion: string;
};
