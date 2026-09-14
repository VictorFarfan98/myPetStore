import { redirect } from "next/navigation";
import { PageContainer } from "@/components/general/page-container";
import { PageHeader } from "@/components/general/page-header";
import { todayInGuatemala } from "@/lib/domain/date-time";
import { auditoriasListarPorDia } from "@/lib/rpc/auditorias";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import nextDynamic from "next/dynamic";

const AuditoriasBrowser = nextDynamic(() => import("./_components/auditorias-browser").then((module) => module.AuditoriasBrowser), { loading: () => <div className="mt-6 h-[36rem] animate-pulse rounded-lg bg-slate-100" /> });

export const dynamic = "force-dynamic";

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
}

export default async function AuditoriasPage({ searchParams }: { searchParams: Promise<{ fecha?: string; hoy?: string; q?: string }> }) {
  const profile = await usuariosObtenerPerfilActual();
  if (profile.error || !["administrador", "propietario"].includes(String(profile.data?.rol))) redirect("/");

  const params = await searchParams;
  const today = todayInGuatemala();
  const date = params.hoy === "1" ? today : validDate(params.fecha) ?? today;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const audits = await auditoriasListarPorDia(date);
  if (audits.error || !audits.data) {
    throw new Error("No se pudieron cargar las auditorías.");
  }
  const userIds = [...new Set(audits.data.datos.flatMap((row) => row.usuario_id ? [row.usuario_id] : []))];
  const branchIds = [...new Set(audits.data.datos.flatMap((row) => row.sucursal_id ? [row.sucursal_id] : []))];
  const supabase = await createUserSupabaseClient();
  const [usersResult, branchesResult] = await Promise.all([
    userIds.length ? supabase.from("usuarios").select("id, nombre, nombre_usuario").in("id", userIds) : Promise.resolve({ data: [], error: null }),
    branchIds.length ? supabase.from("sucursales").select("id, nombre").in("id", branchIds) : Promise.resolve({ data: [], error: null })
  ]);
  if (usersResult.error || branchesResult.error) throw new Error("No se pudieron cargar las auditorías.");

  return <PageContainer><PageHeader eyebrow="Administración" title="Auditoría" description="Consulta los cambios registrados en un día específico y busca por entidad, acción, usuario o motivo." /><AuditoriasBrowser key={`${date}:${query}`} rows={audits.data.datos} users={usersResult.data ?? []} branches={branchesResult.data ?? []} date={date} today={today} query={query} /></PageContainer>;
}
