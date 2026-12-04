import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { CuponRow } from "@/lib/infrastructure/rpc/types/CuponRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";

export type CuponesBrowserProps = {
  coupons: CuponRow[];
  customers: ClienteRow[];
  services: ServicioRow[];
  users: { id: string; nombre: string }[];
  page: number;
  pageSize: number;
  total: number;
  initialCustomerId: number | null;
};
