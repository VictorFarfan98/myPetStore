export type ClienteInsertParams = {
  p_nombre: string;
  p_telefono: string;
  p_email: string | null;
  p_whatsapp_opt_in: boolean;
  p_sms_opt_in: boolean;
  p_notas: string | null;
  p_activo: boolean;
};
