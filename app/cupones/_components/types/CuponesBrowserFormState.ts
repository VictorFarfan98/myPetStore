export type CuponesBrowserFormState = {
  id: string;
  nombre: string;
  cliente_id: string;
  servicio_id: string;
  tipo_descuento: string;
  valor: string;
  fecha_expiracion: string;
  uso_unico: boolean;
  activo: boolean;
  origen: "manual" | "automatico" | "paquete";
};
