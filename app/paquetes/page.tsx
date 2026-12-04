import { redirect } from "next/navigation";
import { PageContainer } from "@/components/general/page-container";
import { PageHeader } from "@/components/general/page-header";
import { paquetesListar } from "@/lib/rpc/paquetes";
import { serviciosListarTodos } from "@/lib/rpc/servicios";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import nextDynamic from "next/dynamic";

const PaquetesBrowser = nextDynamic(() => import("./_components/paquetes-browser").then((module) => module.PaquetesBrowser), { loading: () => <div className="mt-6 h-[36rem] animate-pulse rounded-lg bg-slate-100" /> });

export const dynamic = "force-dynamic";

export default async function PaquetesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const profile = await usuariosObtenerPerfilActual();
  if (profile.error || !["administrador", "propietario"].includes(String(profile.data?.rol))) redirect("/");

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const pageSize = 20;

  const [packages, services] = await Promise.all([
    paquetesListar(pageSize, (page - 1) * pageSize),
    serviciosListarTodos()
  ]);
  if (packages.error || !packages.data || services.error || !services.data) {
    throw new Error("No se pudo cargar la administración de paquetes.");
  }
  const creatorIds = [...new Set(packages.data.datos.map((pkg) => pkg.creado_por_usuario_id))];
  const supabase = await createUserSupabaseClient();
  const usersResult = creatorIds.length ? await supabase.from("usuarios").select("id, nombre").in("id", creatorIds) : { data: [], error: null };
  if (usersResult.error) throw new Error("No se pudo cargar la administración de paquetes.");

  return <PageContainer><PageHeader eyebrow="Ventas y beneficios" title="Paquetes" description="Crea combos de servicios y asígnalos a clientes para generar sus cupones de consumo." /><PaquetesBrowser packages={packages.data.datos} customers={[]} services={services.data.datos.filter((service) => service.activo && !service.es_adicional)} users={usersResult.data ?? []} page={page} pageSize={pageSize} total={packages.data.total} /></PageContainer>;
}
