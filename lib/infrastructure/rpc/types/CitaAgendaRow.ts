import type { DateString } from "./DateString";

export type CitaAgendaRow = {
  id: number;
  inicio_programado: DateString;
  fin_programado: DateString;
  estado: string;
  origen: string;
  activo: boolean;
  mascota: {
    id: number;
    nombre: string;
    especie: string;
    tamano: { id: number; nombre: string };
    cliente: { id: number; nombre: string; telefono: string };
  };
  sucursal: { id: number };
  peluquero: { id: number } | null;
  servicio: { id: number };
  registro_servicio: { estado: string; activo: boolean } | null;
};
