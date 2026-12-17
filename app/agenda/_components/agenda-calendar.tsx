"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar as BigCalendar, dateFnsLocalizer } from "react-big-calendar";
import type { EventPropGetter, SlotInfo, View } from "react-big-calendar";
import { addDays, addMonths, addWeeks, format, getDay, parse, startOfWeek } from "date-fns";
import { es } from "date-fns/locale/es";
import { CalendarPlus, ChevronLeft, ChevronRight, LoaderCircle, MapPin, X } from "lucide-react";
import { getAppointmentDetails } from "../_lib/appointment-details";
import { calendarDateInGuatemala, todayInGuatemala } from "@/lib/domain/date-time";
import type { AppData, Appointment } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScheduleForm } from "./schedule-form";
import type { GroomingCalendarEvent } from "./types/GroomingCalendarEvent";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales: {
    "es-GT": es
  }
});

const viewLabels: Record<View, string> = {
  month: "Mes",
  week: "Semana",
  work_week: "Semana laboral",
  day: "Día",
  agenda: "Lista"
};

const desktopQuery = "(min-width: 1280px) and (pointer: fine)";

function subscribeToDesktopLayout(onChange: () => void) {
  const media = window.matchMedia?.(desktopQuery);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}

function isDesktopLayout() {
  return window.matchMedia?.(desktopQuery).matches ?? true;
}

function initialDesktopLayout() {
  return true;
}

function dateForInput(date: Date) {
  return format(date, "yyyy-MM-dd");
}

function timeForInput(date: Date) {
  return format(date, "HH:mm");
}

function atHour(date: Date, hour: number) {
  const next = new Date(date);
  next.setHours(hour, 0, 0, 0);
  return next;
}

function navigateDate(date: Date, view: View, direction: number) {
  if (view === "month") {
    return addMonths(date, direction);
  }
  if (view === "week") {
    return addWeeks(date, direction);
  }
  return addDays(date, direction);
}

function calendarTitle(date: Date, view: View) {
  if (view === "month") {
    return format(date, "MMMM yyyy", { locale: es });
  }
  if (view === "week") {
    const start = startOfWeek(date, { weekStartsOn: 1 });
    const end = addDays(start, 6);
    return `${format(start, "d MMM", { locale: es })} - ${format(end, "d MMM yyyy", { locale: es })}`;
  }
  return format(date, "EEEE d 'de' MMMM yyyy", { locale: es });
}

function hexToRgba(hexColor: string | undefined, alpha: number) {
  const fallback = "#101010";
  const hex = /^#[0-9A-F]{6}$/i.test(hexColor ?? "") ? hexColor! : fallback;
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function eventStyle(calendarColor?: string): CSSProperties {
  return {
    backgroundColor: hexToRgba(calendarColor, 0.18),
    border: `1px solid ${hexToRgba(calendarColor, 0.44)}`,
    borderLeft: `4px solid ${calendarColor ?? "#101010"}`,
    borderRadius: 8,
    color: "#101010",
    fontWeight: 600,
    paddingLeft: 6
  };
}

function buildEvent(data: AppData, appointment: Appointment): GroomingCalendarEvent {
  const { branch, pet, services, groomer } = getAppointmentDetails(data, appointment);
  return {
    id: appointment.id,
    title: `${appointment.status === "cancelled" ? "Cancelada · " : ""}${pet?.name ?? "Mascota no disponible"} · ${groomer?.name ?? "Groomer no asignado"} · ${branch?.name ?? "Sucursal no disponible"} · ${services.map((service) => service.name).join(", ") || "Servicio no disponible"}`,
    start: calendarDateInGuatemala(appointment.scheduledStart),
    end: calendarDateInGuatemala(appointment.scheduledEnd),
    appointment,
    groomerColor: groomer?.calendarColor
  };
}

export function AgendaCalendar({
  data,
  initialDate = todayInGuatemala(),
  initialView,
  initialBranchId = null
}: {
  data: AppData;
  initialDate?: string;
  initialView?: View;
  initialBranchId?: number | null;
}) {
  const router = useRouter();
  const desktopLayout = useSyncExternalStore(subscribeToDesktopLayout, isDesktopLayout, initialDesktopLayout);
  const [isRefreshing, startRefreshing] = useTransition();
  const [selectedBranchId, setSelectedBranchId] = useState<number | "all">(initialBranchId ?? "all");
  const [selectedGroomerId, setSelectedGroomerId] = useState<number | "all">("all");
  const [selectedDate, setSelectedDate] = useState(new Date(`${initialDate}T12:00:00`));
  const [requestedView, setRequestedView] = useState<View>();
  const [showCancelled, setShowCancelled] = useState(false);
  const [notice, setNotice] = useState("");
  const selectedView = requestedView ?? initialView ?? (desktopLayout ? "week" : "day");
  const [modalState, setModalState] = useState<{ date: string; time: string; appointment?: Appointment } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalOpen = Boolean(modalState);
  const modalTitle = modalState?.appointment?.status === "cancelled" ? "Cita cancelada" : modalState?.appointment ? "Editar cita" : "Nueva cita";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (modalOpen && dialog && !dialog.open) dialog.showModal();
  }, [modalOpen]);

  const updateCalendar = (date: Date, view = selectedView, branchId = selectedBranchId) => {
    setSelectedDate(date);
    setRequestedView(view);
    setSelectedBranchId(branchId);
    const params = new URLSearchParams({ date: dateForInput(date), view });
    if (branchId !== "all") params.set("branch", String(branchId));
    startRefreshing(() => router.push(`/agenda?${params.toString()}`));
  };

  const selectedBranch = data.branches.find((branch) => branch.id === selectedBranchId);
  const groomers = data.users.filter(
    (user) => user.role === "groomer" && (selectedBranchId === "all" || user.branchIds.includes(selectedBranchId))
  );
  const events = useMemo(
    () =>
      data.appointments
        .filter((appointment) => selectedBranchId === "all" || appointment.branchId === selectedBranchId)
        .filter((appointment) => selectedGroomerId === "all" || appointment.groomerId === selectedGroomerId)
        .filter((appointment) => showCancelled || appointment.status !== "cancelled")
        .map((appointment) => buildEvent(data, appointment)),
    [data, selectedBranchId, selectedGroomerId, showCancelled]
  );

  const calendarEventStyle: EventPropGetter<GroomingCalendarEvent> = (event) => ({
    style: eventStyle(event.appointment.status === "cancelled" ? "#64748b" : event.groomerColor)
  });

  const openAppointmentModal = (date: Date, appointment?: Appointment) => {
    setNotice("");
    setModalState({
      date: dateForInput(date),
      time: timeForInput(date),
      appointment
    });
  };

  return (
    <section className="flex h-[calc(100dvh-3.5rem)] min-h-[26rem] flex-col bg-cloud desktop:h-dvh">
      <header className="border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-jade">Agenda</p>
            <h1 className="text-2xl font-semibold text-ink">Calendario de grooming</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {selectedBranch?.name ?? "Todas las sucursales"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-300 bg-white p-1">
              {(["day", "week", "month"] as View[]).map((view) => (
                <Button
                  key={view}
                  aria-pressed={selectedView === view}
                  className={`min-h-11 rounded-md px-3 text-sm font-semibold transition ${
                    selectedView === view ? "" : "text-slate-600 hover:bg-cloud"
                  }`}
                  variant={selectedView === view ? "secondary" : "ghost"}
                  type="button"
                  onClick={() => updateCalendar(selectedDate, view)}
                >
                  {viewLabels[view]}
                </Button>
              ))}
            </div>
            <div className="flex items-center rounded-lg border border-slate-300 bg-white">
              <Button
                className="rounded-l-lg text-slate-600 hover:bg-cloud"
                size="icon"
                variant="ghost"
                type="button"
                onClick={() => updateCalendar(navigateDate(selectedDate, selectedView, -1))}
                aria-label="Anterior"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                className="min-h-11 rounded-none border-x border-slate-300 px-3 text-sm font-semibold text-slate-600 hover:bg-cloud"
                variant="ghost"
                type="button"
                onClick={() => updateCalendar(new Date(`${todayInGuatemala()}T12:00:00`))}
              >
                Hoy
              </Button>
              <Button
                className="rounded-r-lg text-slate-600 hover:bg-cloud"
                size="icon"
                variant="ghost"
                type="button"
                onClick={() => updateCalendar(navigateDate(selectedDate, selectedView, 1))}
                aria-label="Siguiente"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <select
              aria-label="Sucursal"
              className="focus-ring min-h-11 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base desktop:text-sm"
              value={selectedBranchId}
              onChange={(event) => {
                const branchId = event.target.value === "all" ? "all" : Number(event.target.value);
                setSelectedGroomerId("all");
                updateCalendar(selectedDate, selectedView, branchId);
              }}
            >
              <option value="all">Todas las sucursales</option>
              {data.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Groomer"
              className="focus-ring min-h-11 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base desktop:text-sm"
              value={selectedGroomerId}
              onChange={(event) => setSelectedGroomerId(event.target.value === "all" ? "all" : Number(event.target.value))}
            >
              <option value="all">Todos los groomers</option>
              {groomers.map((groomer) => (
                <option key={groomer.id} value={groomer.id}>
                  {groomer.name}
                </option>
              ))}
            </select>
            <Input
              aria-label="Fecha del calendario"
              className="min-h-11 w-auto max-w-full text-base desktop:text-sm"
              type="date"
              value={dateForInput(selectedDate)}
              onChange={(event) => updateCalendar(new Date(`${event.target.value}T12:00:00-06:00`))}
            />
            <label className="flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-slate-700">
              <input className="focus-ring h-4 w-4 accent-jade" type="checkbox" checked={showCancelled} onChange={(event) => setShowCancelled(event.target.checked)} />
              Mostrar canceladas
            </label>
            <Button
              className="min-h-11 text-sm shadow-panel"
              variant="secondary"
              type="button"
              onClick={() => openAppointmentModal(atHour(selectedDate, 9))}
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Agendar cita
            </Button>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 p-3">
        <Card className="relative flex h-full flex-col p-3" aria-busy={isRefreshing}>
          <div className="mb-3 text-center text-sm font-bold capitalize text-ink">
            {calendarTitle(selectedDate, selectedView)}
          </div>
          <div className={`min-h-0 flex-1 overflow-x-auto ${selectedView === "day" ? "" : "[&>.rbc-calendar]:min-w-[40rem]"}`}>
            <BigCalendar<GroomingCalendarEvent>
              culture="es-GT"
              date={selectedDate}
              dayLayoutAlgorithm="no-overlap"
              endAccessor="end"
              eventPropGetter={calendarEventStyle}
              events={events}
              localizer={localizer}
              max={atHour(selectedDate, 18)}
              messages={{
                allDay: "Todo el día",
                date: "Fecha",
                day: "Día",
                event: "Cita",
                month: "Mes",
                next: "Siguiente",
                noEventsInRange: "No hay citas en este rango.",
                previous: "Anterior",
                showMore: (total) => `+${total} más`,
                time: "Hora",
                today: "Hoy",
                tomorrow: "Mañana",
                week: "Semana",
                yesterday: "Ayer"
              }}
              min={atHour(selectedDate, 8)}
              onNavigate={(date) => updateCalendar(date)}
              onSelectEvent={(event) => openAppointmentModal(event.start, event.appointment)}
              onSelectSlot={(slotInfo: SlotInfo) => openAppointmentModal(slotInfo.start)}
              onView={(view) => updateCalendar(selectedDate, view)}
              popup
              selectable
              startAccessor="start"
              step={30}
              timeslots={2}
              titleAccessor="title"
              toolbar={false}
              view={selectedView}
              views={["day", "week", "month"]}
            />
          </div>
          {isRefreshing && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-white/60">
              <div className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-ink shadow-panel" role="status" aria-live="polite">
                <LoaderCircle className="h-4 w-4 animate-spin text-jade" aria-hidden="true" />
                Actualizando agenda…
              </div>
            </div>
          )}
        </Card>
      </div>

      <div role="status" className={notice ? "mx-3 mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900" : "sr-only"}>{notice}</div>

      {modalState && (
        <dialog
          ref={dialogRef}
          aria-labelledby="appointment-dialog-title"
          className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-auto overscroll-contain rounded-lg bg-white p-5 shadow-2xl backdrop:bg-ink/60"
          onClose={() => setModalState(null)}
        >
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p id="appointment-dialog-title" className="text-xs font-semibold uppercase tracking-wide text-jade">{modalTitle}</p>
              <h2 className="text-xl font-semibold text-ink">
                {modalState.date} · {modalState.time}
              </h2>
            </div>
            <Button
              className="min-h-11 min-w-11 text-slate-500 hover:bg-cloud hover:text-ink"
              size="icon"
              variant="ghost"
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar modal"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
          <ScheduleForm
            key={modalState.appointment?.id ?? `${modalState.date}-${modalState.time}`}
            data={data}
            initialDate={modalState.date}
            initialTime={modalState.time}
            appointment={modalState.appointment}
            onSaved={(outcome) => {
              if (outcome === "cancelled") setNotice("Cita cancelada.");
              else dialogRef.current?.close();
              startRefreshing(() => router.refresh());
            }}
          />
        </dialog>
      )}
    </section>
  );
}
