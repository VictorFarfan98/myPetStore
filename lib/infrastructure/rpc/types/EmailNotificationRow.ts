import type { DateString } from "./DateString";

export type EmailNotificationRow = {
  id: number;
  registro_servicio_id: number;
  cita_id: number;
  cliente_id: number;
  tipo_notificacion: string;
  destinatario: string | null;
  proveedor: string;
  estado: "pending" | "sent" | "failed";
  intentos: number;
  proveedor_mensaje_id: string | null;
  ultimo_error: string | null;
  enviado_en: DateString | null;
  procesando_token?: string | null;
  procesando_en?: DateString | null;
  creado_en: DateString;
  actualizado_en: DateString;
  cliente_nombre: string;
  mascota_nombre: string;
  sucursal_nombre: string;
  servicio_nombre: string;
};
