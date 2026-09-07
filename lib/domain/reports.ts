import { statusLabels } from "../labels";
import type { AppData, Appointment, AppointmentStatus } from "../types";
import { isTerminalStatus } from "./appointment-rules";
import { minutesBetween } from "./date-time";

export function getStatusCounts(appointments: Appointment[]) {
  const counts = Object.fromEntries(
    Object.keys(statusLabels).map((status) => [status, 0])
  ) as Record<AppointmentStatus, number>;

  appointments.forEach((appointment) => {
    counts[appointment.status] += 1;
  });

  return counts;
}

export function getCompletedByGroomer(data: AppData) {
  return data.users
    .filter((user) => user.role === "groomer")
    .map((groomer) => {
      const completed = data.appointments.filter(
        (appointment) => appointment.groomerId === groomer.id && appointment.status === "completed"
      );
      const durations = completed
        .map((appointment) => {
          const record = data.groomingRecords.find((item) => item.appointmentId === appointment.id);
          return minutesBetween(record?.actualStart, record?.actualEnd);
        })
        .filter((duration): duration is number => duration !== null);

      const averageDuration =
        durations.length > 0
          ? Math.round(durations.reduce((total, duration) => total + duration, 0) / durations.length)
          : 0;

      return {
        groomer,
        completed: completed.length,
        averageDuration
      };
    });
}

export function getCompletedByBranch(data: AppData) {
  return data.branches.map((branch) => ({
    branch,
    completed: data.appointments.filter(
      (appointment) => appointment.branchId === branch.id && appointment.status === "completed"
    ).length,
    upcoming: data.appointments.filter(
      (appointment) =>
        appointment.branchId === branch.id &&
        !isTerminalStatus(appointment.status) &&
        new Date(appointment.scheduledStart).getTime() >= Date.now()
    ).length
  }));
}

export function getPetHistory(data: AppData, petId: number) {
  return data.appointments
    .filter((appointment) => appointment.petId === petId)
    .sort(
      (first, second) =>
        new Date(second.scheduledStart).getTime() - new Date(first.scheduledStart).getTime()
    );
}
