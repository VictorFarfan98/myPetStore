import { formatGuatemalaDateTime } from "@/lib/domain/date-time";

export function buildReminderMessage(args: {
  customerName: string;
  petName: string;
  branchName: string;
  appointmentStart: string;
  serviceNames: string[];
}) {
  const services = args.serviceNames.join(", ");
  return `Hola ${args.customerName}, le recordamos la cita de grooming de ${args.petName} para ${services} en ${args.branchName}, ${formatGuatemalaDateTime(args.appointmentStart)}. Responda CONFIRMAR para confirmar o REPROGRAMAR si necesita otra hora.`;
}
