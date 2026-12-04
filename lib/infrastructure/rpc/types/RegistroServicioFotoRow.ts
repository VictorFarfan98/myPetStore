import type { DateString } from "./DateString";

export type RegistroServicioFotoRow = {
  id: number;
  registro_servicio_id: number;
  momento: "ingreso" | "egreso";
  ruta_storage: string;
  subida_en: DateString;
};
