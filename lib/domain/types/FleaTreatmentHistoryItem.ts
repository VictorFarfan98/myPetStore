export type FleaTreatmentHistoryItem = {
  id: string;
  kind: "collar" | "pastilla" | "pipeta";
  product: string;
  appliedAt: string;
  nextApplicationDate: string;
};
