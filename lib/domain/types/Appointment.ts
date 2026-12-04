import type { AppointmentSource } from "./AppointmentSource";
import type { AppointmentStatus } from "./AppointmentStatus";

export type Appointment = {
  id: number;
  branchId: number;
  petId: number;
  groomerId: number;
  serviceIds: number[];
  scheduledStart: string;
  scheduledEnd: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  notes: string;
  createdById: number;
};
