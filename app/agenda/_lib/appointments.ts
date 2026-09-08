import type { AppointmentGateway, CreateAppointmentInput } from "@/lib/application/types";

export function createAppointment(input: CreateAppointmentInput, gateway: AppointmentGateway) {
  return gateway.create(input);
}
