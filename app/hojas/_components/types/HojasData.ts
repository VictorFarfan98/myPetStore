import type { AppData } from "@/lib/domain/types";
import type { FleaTreatment } from "@/lib/domain/types/FleaTreatment";

export type HojasData = AppData & {
  fleaTreatmentsByRecord: Record<number, FleaTreatment[]>;
  closedAppointmentIds: number[];
};
