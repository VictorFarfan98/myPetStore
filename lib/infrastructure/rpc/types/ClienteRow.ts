export type ClienteRow = {
  id: number;
  nombre: string;
  telefono: string;
  email: string | null;
  whatsapp_opt_in: boolean;
  sms_opt_in: boolean;
  notas: string | null;
  activo: boolean;
};
