"use client";

import type { CSSProperties } from "react";
import { useMemo, useState, useTransition } from "react";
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
  day: "Dia",
  agenda: "Lista"
};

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
    title: `${pet?.name ?? "Mascota no disponible"} · ${groomer?.name ?? "Groomer no asignado"} · ${branch?.name ?? "Sucursal no disponible"} · ${services.map((service) => service.name).join(", ") || "Servicio no disponible"}`,
    start: calendarDateInGuatemala(appointment.scheduledStart),
    end: calendarDateInGuatemala(appointment.scheduledEnd),
    appointment,
    groomerColor: groomer?.calendarColor
  };
}

export function AgendaCalendar({
  data,
  initialDate = todayInGuatemala(),
  initialView = "week",
  initialBranchId = null
}: {
  data: AppData;
  initialDate?: string;
  initialView?: View;
  initialBranchId?: number | null;
}) {
  const router = useRouter();
  const isWorker = data.currentUserRole === "groomer" || data.currentUserRole === "driver";
  const isGroomer = data.currentUserRole === "groomer";
  const [isRefreshing, startRefreshing] = useTransition();
  const [selectedBranchId, setSelectedBranchId] = useState<number | "all">(initialBranchId ?? "all");
  const [selectedGroomerId, setSelectedGroomerId] = useState<number | "all">("all");
  const [selectedDate, setSelectedDate] = useState(new Date(`${initialDate}T12:00:00`));
  const [selectedView, setSelectedView] = useState<View>(initialView);
  const [modalState, setModalState] = useState<{ date: string; time: string; appointment?: Appointment } | null>(null);

  const updateCalendar = (date: Date, view = selectedView, branchId = selectedBranchId) => {
    setSelectedDate(date);
    setSelectedView(view);
    setSelectedBranchId(branchId);
    const params = new URLSearchParams({ date: dateForInput(date), view });
    if (branchId !== "all") params.set("branch", String(branchId));
    startRefreshing(() => router.push(`/agenda?${params.toString()}`));
  };

  const selectedBranch = data.branches.find((branch) => branch.id === selectedBranchId);
  const groomers = data.users.filter(
    (user) => user.role === "groomer" && (!isGroomer || user.id === data.currentGroomerId) && (selectedBranchId === "all" || user.branchIds.includes(selectedBranchId))
  );
  const events = useMemo(
    () =>
      data.appointments
        .filter((appointment) => selectedBranchId === "all" || appointment.branchId === selectedBranchId)
        .filter((appointment) => !isGroomer || appointment.groomerId === data.currentGroomerId)
        .filter((appointment) => selectedGroomerId === "all" || appointment.groomerId === selectedGroomerId)
        .map((appointment) => buildEvent(data, appointment)),
    [data, isGroomer, selectedBranchId, selectedGroomerId]
  );

  const calendarEventStyle: EventPropGetter<GroomingCalendarEvent> = (event) => ({
    style: eventStyle(event.groomerColor)
  });

  const openAppointmentModal = (date: Date, appointment?: Appointment) => {
    setModalState({
      date: dateForInput(date),
      time: timeForInput(date),
      appointment
    });
  };

  return (
    <section className="flex h-screen flex-col overflow-hidden bg-cloud">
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
                  className={`h-auto rounded-md px-3 py-1.5 text-sm font-semibold transition ${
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
                className="h-10 rounded-none border-x border-slate-300 px-3 text-sm font-semibold text-slate-600 hover:bg-cloud"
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
              className="focus-ring rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              className="focus-ring rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              className="w-auto text-sm"
              type="date"
              value={dateForInput(selectedDate)}
              onChange={(event) => updateCalendar(new Date(`${event.target.value}T12:00:00-06:00`))}
            />
            {!isWorker && <Button
              className="text-sm shadow-panel"
              variant="secondary"
              type="button"
              onClick={() => openAppointmentModal(atHour(selectedDate, 9))}
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Agendar cita
            </Button>}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 p-3">
        <Card className="relative h-full p-3" aria-busy={isRefreshing}>
          <div className="mb-3 text-center text-sm font-bold capitalize text-ink">
            {calendarTitle(selectedDate, selectedView)}
          </div>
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
              allDay: "Todo el dia",
              date: "Fecha",
              day: "Dia",
              event: "Cita",
              month: "Mes",
              next: "Siguiente",
              noEventsInRange: "No hay citas en este rango.",
              previous: "Anterior",
              showMore: (total) => `+${total} mas`,
              time: "Hora",
              today: "Hoy",
              tomorrow: "Manana",
              week: "Semana",
              yesterday: "Ayer"
            }}
            min={atHour(selectedDate, 8)}
            onNavigate={(date) => updateCalendar(date)}
            onSelectEvent={(event) => { if (!isWorker) openAppointmentModal(event.start, event.appointment); }}
            onSelectSlot={(slotInfo: SlotInfo) => { if (!isWorker) openAppointmentModal(slotInfo.start); }}
            onView={(view) => updateCalendar(selectedDate, view)}
            popup
            selectable={!isWorker}
            startAccessor="start"
            step={30}
            timeslots={2}
            titleAccessor="title"
            toolbar={false}
            view={selectedView}
            views={["day", "week", "month"]}
          />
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

      {modalState && !isWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-auto rounded-lg bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-jade">{modalState.appointment ? "Editar cita" : "Nueva cita"}</p>
                <h2 className="text-xl font-semibold text-ink">
                  {modalState.date} · {modalState.time}
                </h2>
              </div>
              <Button
                className="text-slate-500 hover:bg-cloud hover:text-ink"
                size="icon"
                variant="ghost"
                type="button"
                onClick={() => setModalState(null)}
                aria-label="Cerrar modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <ScheduleForm
              key={`${modalState.date}-${modalState.time}`}
              data={data}
              initialDate={modalState.date}
              initialTime={modalState.time}
              appointment={modalState.appointment}
              onSaved={() => {
                setModalState(null);
                startRefreshing(() => router.refresh());
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
