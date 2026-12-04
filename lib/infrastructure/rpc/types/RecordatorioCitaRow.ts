import type { DateString } from "./DateString";

export type RecordatorioCitaRow = {
  id: number;
  cita_id: number;
  canal: string;
  numero_destino: string;
  mensaje: string;
  enviado_en: DateString;
  activo: boolean;
};
