import type { Appointment } from "@/lib/domain/types/Appointment";

export type GroomingCalendarEvent = {
  id: number;
  title: string;
  start: Date;
  end: Date;
  appointment: Appointment;
  groomerColor?: string;
};
