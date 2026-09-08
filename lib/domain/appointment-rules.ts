import type { Appointment, AppointmentStatus } from "./types";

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
