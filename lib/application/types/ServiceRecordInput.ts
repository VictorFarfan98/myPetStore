import type { ServiceRecordDetails } from "./ServiceRecordDetails";

export type ServiceRecordInput = ServiceRecordDetails & {
  appointmentId: number | null;
  recordId: number | null;
  additionalServices: Array<{ serviceId: number; quantity: number }>;
  additionalServicesConfigured: boolean;
  usePromotion: boolean;
  intakePhotoPaths: string[];
  completionPhotoPaths: string[];
};
