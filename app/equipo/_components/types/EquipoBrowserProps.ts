import type { PeluqueroRow } from "@/lib/infrastructure/rpc/types/PeluqueroRow";
import type { SucursalRow } from "@/lib/infrastructure/rpc/types/SucursalRow";
import type { UsuarioRow } from "@/lib/infrastructure/rpc/types/UsuarioRow";
import type { UsuarioSucursalRow } from "@/lib/infrastructure/rpc/types/UsuarioSucursalRow";

export type EquipoBrowserProps = { managers: UsuarioRow[]; groomers: PeluqueroRow[]; branches: SucursalRow[]; assignments: UsuarioSucursalRow[]; page: number; pageSize: number; total: number };
