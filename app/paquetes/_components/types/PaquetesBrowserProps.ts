import type { ClienteRow } from "@/lib/infrastructure/rpc/types/ClienteRow";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";

export type PaquetesBrowserProps = { packages: PaqueteRow[]; customers: ClienteRow[]; services: ServicioRow[]; users: { id: string; nombre: string }[]; page: number; pageSize: number; total: number };
