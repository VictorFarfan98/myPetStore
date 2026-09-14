import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";
import type { UsuarioRow } from "@/lib/infrastructure/rpc/types/UsuarioRow";

export type PaquetesBrowserProps = { packages: PaqueteRow[]; customers: ClienteRow[]; services: ServicioRow[]; users: UsuarioRow[]; page: number; pageSize: number; total: number };
