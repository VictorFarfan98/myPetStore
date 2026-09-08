import type { AppointmentStatus } from "./types";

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
