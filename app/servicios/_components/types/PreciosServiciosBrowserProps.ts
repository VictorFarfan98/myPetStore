import type { PrecioServicioRow } from "@/lib/infrastructure/rpc/types/PrecioServicioRow";
import type { ServicioRow } from "@/lib/infrastructure/rpc/types/ServicioRow";
import type { TamanoRow } from "@/lib/infrastructure/rpc/types/TamanoRow";

export type PreciosServiciosBrowserProps = { rows: PrecioServicioRow[]; services: ServicioRow[]; sizes: TamanoRow[] };
