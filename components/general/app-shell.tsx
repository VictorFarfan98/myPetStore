import type { ReactNode } from "react";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { AppShellClient } from "./app-shell-client";

export async function AppShell({ children }: { children: ReactNode }) {
  const profile = await usuariosObtenerPerfilActual();
  const role = typeof profile.data?.rol === "string" ? profile.data.rol : undefined;
  const userName = typeof profile.data?.nombre === "string" ? profile.data.nombre : undefined;

  return <AppShellClient role={role} userName={userName}>{children}</AppShellClient>;
}
