import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { CuponRow } from "@/lib/infrastructure/rpc/types/CuponRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";
import type { UsuarioRow } from "@/lib/infrastructure/rpc/types/UsuarioRow";

export type CuponesBrowserProps = {
  coupons: CuponRow[];
  customers: ClienteRow[];
  services: ServicioRow[];
  users: UsuarioRow[];
  page: number;
  pageSize: number;
  total: number;
  initialCustomerId: number | null;
};
