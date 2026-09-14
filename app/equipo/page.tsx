import { redirect } from "next/navigation";
import { PageContainer } from "@/components/general/page-container";
import { PageHeader } from "@/components/general/page-header";
import { peluquerosListarTodos } from "@/lib/rpc/peluqueros";
import { sucursalesListarTodos } from "@/lib/rpc/sucursales";
import { usuariosListarTodos } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListarTodos } from "@/lib/rpc/usuarios_sucursales";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import nextDynamic from "next/dynamic";

const EquipoBrowser = nextDynamic(() => import("./_components/equipo-browser").then((module) => module.EquipoBrowser), { loading: () => <div className="mt-6 h-[36rem] animate-pulse rounded-lg bg-slate-100" /> });

export const dynamic = "force-dynamic";

export default async function EquipoPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const profile = await usuariosObtenerPerfilActual();
  if (profile.error || !["administrador", "propietario"].includes(String(profile.data?.rol))) redirect("/");
  const params = await searchParams;
  const pageSize = 20;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const [managers, groomers, branches, assignments] = await Promise.all([usuariosListarTodos(pageSize, (page - 1) * pageSize), peluquerosListarTodos(null, 0), sucursalesListarTodos(null, 0), usuariosSucursalesListarTodos(null, 0)]);
  if (managers.error || !managers.data || groomers.error || !groomers.data || branches.error || !branches.data || assignments.error || !assignments.data) throw new Error("No se pudo cargar el equipo.");

  return <PageContainer><PageHeader eyebrow="Administración" title="Equipo" description="Administra usuarios del sistema y groomistas disponibles para la operación." /><EquipoBrowser managers={managers.data.datos} groomers={groomers.data.datos} branches={branches.data.datos} assignments={assignments.data.datos} page={page} pageSize={pageSize} total={managers.data.total} /></PageContainer>;
}
