import { redirect } from "next/navigation";
import { PageContainer } from "@/components/general/page-container";
import { PageHeader } from "@/components/general/page-header";
import { clientesListarTodos, clientesObtenerPorId } from "@/lib/rpc/clientes";
import { cuponesListarPorClienteAdmin, cuponesListarTodos } from "@/lib/rpc/cupones";
import { serviciosListarTodos } from "@/lib/rpc/servicios";
import { usuariosListarTodos, usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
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
  const [coupons, customers, services, users, selectedCustomer] = await Promise.all([
    customerId ? cuponesListarPorClienteAdmin(customerId, pageSize, (page - 1) * pageSize) : cuponesListarTodos(pageSize, (page - 1) * pageSize),
    clientesListarTodos(20, 0),
    serviciosListarTodos(),
    usuariosListarTodos(50, 0),
    customerId ? clientesObtenerPorId(customerId) : Promise.resolve(null)
  ]);
  if (coupons.error || customers.error || services.error || users.error || !coupons.data || !customers.data || !services.data || !users.data) {
    throw new Error("No se pudo cargar la administración de cupones.");
  }

  const customerRows = selectedCustomer?.data && !customers.data.datos.some((customer) => customer.id === selectedCustomer.data?.id) ? [selectedCustomer.data, ...customers.data.datos] : customers.data.datos;
  return <PageContainer><PageHeader eyebrow="Promociones" title="Cupones" description="Administra recompensas y promociones aplicables a los servicios." /><CuponesBrowser key={`${page}:${customerId ?? "todos"}`} coupons={coupons.data.datos} customers={customerRows} services={services.data.datos.filter((service) => !service.es_adicional)} users={users.data.datos} page={page} pageSize={pageSize} total={coupons.data.total} initialCustomerId={customerId} /></PageContainer>;
}
