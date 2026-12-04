import { redirect } from "next/navigation";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";

export async function requireBackOfficeAccess() {
  const profile = await usuariosObtenerPerfilActual();
  if (profile.error) redirect("/hojas");
  return profile;
}
