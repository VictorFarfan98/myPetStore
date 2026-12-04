import { redirect } from "next/navigation";
import { PageContainer } from "@/components/general/page-container";
import { PageHeader } from "@/components/general/page-header";
import { cuponesListarPorClienteAdmin, cuponesListarTodos } from "@/lib/rpc/cupones";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { serviciosListarTodos } from "@/lib/rpc/servicios";
import { usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import nextDynamic from "next/dynamic";

const CuponesBrowser = nextDynamic(() => import("./_components/cupones-browser").then((module) => module.CuponesBrowser), { loading: () => <div className="mt-6 h-[36rem] animate-pulse rounded-lg bg-slate-100" /> });

export const dynamic = "force-dynamic";

export default async function CuponesPage({ searchParams }: { searchParams: Promise<{ page?: string; cliente_id?: string }> }) {
  const profile = await usuariosObtenerPerfilActual();
  if (profile.error || !["administrador", "propietario"].includes(String(profile.data?.rol))) redirect("/");

  const params = await searchParams;
  const pageSize = 20;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const parsedCustomerId = Number.parseInt(params.cliente_id ?? "", 10);
  const customerId = Number.isInteger(parsedCustomerId) && parsedCustomerId > 0 ? parsedCustomerId : null;
  const [coupons, services] = await Promise.all([
    customerId ? cuponesListarPorClienteAdmin(customerId, pageSize, (page - 1) * pageSize) : cuponesListarTodos(pageSize, (page - 1) * pageSize),
    serviciosListarTodos()
  ]);
  if (coupons.error || services.error || !coupons.data || !services.data) {
    throw new Error("No se pudo cargar la administración de cupones.");
  }
  const creatorIds = [...new Set(coupons.data.datos.flatMap((coupon) => coupon.creado_por_usuario_id ? [coupon.creado_por_usuario_id] : []))];
  const creatorSupabase = await createUserSupabaseClient();
  const usersResult = creatorIds.length ? await creatorSupabase.from("usuarios").select("id, nombre").in("id", creatorIds) : { data: [], error: null };
  if (usersResult.error) throw new Error("No se pudo cargar la administración de cupones.");

  const customerIds = [...new Set([customerId, ...coupons.data.datos.map((coupon) => coupon.cliente_id)].filter((id): id is number => id !== null))];
  const supabase = await createUserSupabaseClient();
  const customersResult = customerIds.length
    ? await supabase.from("clientes").select("id, nombre, telefono, email, whatsapp_opt_in, sms_opt_in, notas, activo").in("id", customerIds)
    : { data: [], error: null };
  if (customersResult.error) throw new Error("No se pudieron cargar los clientes de los cupones.");

  const customerRows = customersResult.data ?? [];
  return <PageContainer><PageHeader eyebrow="Promociones" title="Cupones" description="Administra recompensas y promociones aplicables a los servicios." /><CuponesBrowser key={`${page}:${customerId ?? "todos"}`} coupons={coupons.data.datos} customers={customerRows} services={services.data.datos.filter((service) => !service.es_adicional)} users={usersResult.data ?? []} page={page} pageSize={pageSize} total={coupons.data.total} initialCustomerId={customerId} /></PageContainer>;
}
