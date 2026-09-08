import type { Appointment } from "@/lib/domain/types";
import { isTerminalStatus } from "@/lib/domain/appointment-rules";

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
