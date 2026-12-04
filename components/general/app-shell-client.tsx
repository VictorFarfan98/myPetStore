"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  History,
  LogOut,
  Mail,
  Menu,
  Package,
  PawPrint,
  Scissors,
  Settings,
  Store,
  TicketPercent,
  UserCog,
  UsersRound,
  X
} from "lucide-react";
import { signOut } from "@/lib/auth-actions";
import { Button } from "@/components/ui/button";
import logo from "../../logo/Mirandas logo.svg";

const navItems = [
  { label: "Panel", href: "/", icon: BarChart3 },
  { label: "Agenda", href: "/agenda", icon: CalendarDays },
  { label: "Hojas", href: "/hojas", icon: ClipboardCheck },
  { label: "Mascotas", href: "/mascotas", icon: PawPrint },
  { label: "Clientes", href: "/clientes", icon: UsersRound },
  { label: "Cupones", href: "/cupones", icon: TicketPercent },
  { label: "Paquetes", href: "/paquetes", icon: Package },
  { label: "Servicios", href: "/servicios", icon: Scissors },
  { label: "Sucursales", href: "/sucursales", icon: Store },
  { label: "Equipo", href: "/equipo", icon: UserCog },
  { label: "Configuración", href: "/configuracion", icon: Settings },
  { label: "Reportes", href: "/reportes", icon: ClipboardList },
  { label: "Auditoría", href: "/auditorias", icon: History },
  { label: "Correos", href: "/correos", icon: Mail }
];

const workerRestrictedPaths = ["/", "/mascotas", "/clientes", "/servicios", "/correos"];

export function AppShellClient({ children, role, userName }: { children: ReactNode; role?: string; userName?: string }) {
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  if (pathname === "/login") return <>{children}</>;

  const canManageAdmin = role === "administrador" || role === "propietario";
  const canViewReports = canManageAdmin || role === "encargado";
  const canViewBackOffice = role !== undefined && !["groomer", "driver"].includes(role);

  return (
    <div className="min-h-screen bg-cloud">
      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 bg-brand-black px-3 text-white desktop:fixed desktop:inset-y-0 desktop:left-0 desktop:h-auto desktop:w-64 desktop:flex-col desktop:items-stretch desktop:justify-start desktop:px-4 desktop:py-5"
        onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen) {
            setMenuPath(null);
            if (menuButton.current?.offsetWidth) menuButton.current.focus();
          }
        }}
      >
        <Link className="flex min-h-11 items-center gap-2 rounded px-1 focus-visible:outline-brand-gold desktop:gap-3 desktop:px-2" href={canViewBackOffice ? "/" : "/agenda"} onClick={() => setMenuPath(null)}>
          <span className="flex h-10 w-10 items-center justify-center">
            <Image src={logo} alt="" width={32} height={32} className="object-contain" />
          </span>
          <span className="text-sm font-semibold desktop:text-base">Miranda&apos;s Pet Boutique</span>
        </Link>
        <Button
          ref={menuButton}
          aria-controls="app-navigation"
          aria-expanded={menuOpen}
          className="min-h-11 border border-white/30 text-white hover:bg-white/10 focus-visible:ring-brand-gold focus-visible:ring-offset-brand-black desktop:hidden"
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
          type="button"
          variant="ghost"
        >
          {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          Menú
        </Button>
        <div id="app-navigation" className={`absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] flex-col overflow-y-auto overscroll-contain bg-brand-black p-3 shadow-panel desktop:static desktop:flex desktop:max-h-none desktop:flex-1 desktop:p-0 desktop:shadow-none ${menuOpen ? "flex" : "hidden"}`}>
          {userName && <p className="mt-4 px-2 text-sm font-medium text-slate-300">Hola {userName}</p>}
          <nav aria-label="Navegación principal" className="mt-3 grid gap-1 sm:grid-cols-2 desktop:mt-5 desktop:grid-cols-1">
            {navItems.filter((item) => (item.href === "/reportes" ? canViewReports : workerRestrictedPaths.includes(item.href) ? canViewBackOffice : !["/sucursales", "/equipo", "/configuracion", "/cupones", "/paquetes", "/auditorias"].includes(item.href) || canManageAdmin)).map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition focus-visible:outline-brand-gold ${
                    isActive ? "bg-brand-gold text-brand-black" : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                  href={item.href}
                  onClick={() => setMenuPath(null)}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <form action={signOut} className="mt-auto pt-3 desktop:pt-6">
            <Button
              className="min-h-11 w-full justify-start px-3 py-2.5 text-slate-300 hover:bg-white/10 hover:text-white focus-visible:ring-brand-gold focus-visible:ring-offset-brand-black"
              type="submit"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Cerrar sesión
            </Button>
          </form>
        </div>
      </header>
      <main className="min-w-0 desktop:pl-64">{children}</main>
    </div>
  );
}
