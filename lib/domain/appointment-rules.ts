import type { AppData, Appointment, AppointmentStatus, Service } from "../types";

const terminalStatuses: AppointmentStatus[] = ["completed", "cancelled", "no_show"];

export const allowedTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  scheduled: ["confirmed", "cancelled", "no_show"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  no_show: []
};

export function canTransitionStatus(from: AppointmentStatus, to: AppointmentStatus) {
  return allowedTransitions[from].includes(to);
}

export function isTerminalStatus(status: AppointmentStatus) {
  return terminalStatuses.includes(status);
}

export function hasGroomerConflict(
  appointments: Appointment[],
  candidate: Pick<Appointment, "groomerId" | "scheduledStart" | "scheduledEnd"> & { id?: number }
) {
  const start = new Date(candidate.scheduledStart).getTime();
  const end = new Date(candidate.scheduledEnd).getTime();

  return appointments.some((appointment) => {
    if (appointment.id === candidate.id) return false;
    if (appointment.groomerId !== candidate.groomerId) return false;
    if (isTerminalStatus(appointment.status)) return false;

    const appointmentStart = new Date(appointment.scheduledStart).getTime();
    const appointmentEnd = new Date(appointment.scheduledEnd).getTime();
    return start < appointmentEnd && end > appointmentStart;
  });
}

export function getAppointmentDetails(data: AppData, appointment: Appointment) {
  const branch = data.branches.find((item) => item.id === appointment.branchId);
  const pet = data.pets.find((item) => item.id === appointment.petId);
  const customer = pet ? data.customers.find((item) => item.id === pet.customerId) : undefined;
  const groomer = data.users.find((item) => item.role === "groomer" && item.id === appointment.groomerId);
  const services = appointment.serviceIds
    .map((serviceId) => data.services.find((item) => item.id === serviceId))
    .filter((service): service is Service => Boolean(service));
  const groomingRecord = data.groomingRecords.find((record) => record.appointmentId === appointment.id);

  return { branch, pet, customer, groomer, services, groomingRecord };
}
