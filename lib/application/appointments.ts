import type { AppointmentGateway, CreateAppointmentInput } from "./types";

export function createAppointment(input: CreateAppointmentInput, gateway: AppointmentGateway) {
  return gateway.create(input);
}
