export type ReminderLog = {
  id: number;
  appointmentId: number;
  channel: "whatsapp";
  messageTemplate: string;
  manualStatus: "drafted" | "sent" | "skipped";
  timestamp: string;
};
