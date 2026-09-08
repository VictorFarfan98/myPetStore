import type { CreateAppointmentInput } from "./CreateAppointmentInput";

export type AppointmentGateway = {
  create(input: CreateAppointmentInput): Promise<void>;
};
