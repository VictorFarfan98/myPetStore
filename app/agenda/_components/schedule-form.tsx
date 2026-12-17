"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CalendarPlus, CheckCircle2, Wand2 } from "lucide-react";
import { canTransitionStatus, hasGroomerConflict } from "@/lib/domain/appointment-rules";
import { dateInGuatemala, todayInGuatemala } from "@/lib/domain/date-time";
import { buildReminderMessage } from "@/lib/domain/reminder-formatting";
import { mapCustomer, mapPet } from "@/lib/app-data-mappers";
import type { AppData, Appointment } from "@/lib/domain/types";
import { cancelCita, createCita, deleteCita, searchCitaMascotas, updateCita } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { getAppointmentDetails } from "../_lib/appointment-details";

const sourceValues: Record<Appointment["source"], string> = {
  phone: "telefono",
  walk_in: "presencial",
  whatsapp: "whatsapp",
  google: "google",
  whatsapp_ad: "pauta_whatsapp",
  instagram_ad: "pauta_instagram",
  home_service: "servicio_domicilio",
  online: "presencial"
};

export function ScheduleForm({
  data,
  initialDate = todayInGuatemala(),
  initialTime = "15:00",
  appointment,
  onSaved
}: {
  data: AppData;
  initialDate?: string;
  initialTime?: string;
  appointment?: Appointment;
  onSaved?: (outcome: "saved" | "cancelled") => void;
}) {
  const [availablePets, setAvailablePets] = useState(data.pets);
  const [availableCustomers, setAvailableCustomers] = useState(data.customers);
  const [branchId, setBranchId] = useState(appointment?.branchId ?? data.branches[0]?.id ?? 0);
  const [petId, setPetId] = useState(appointment?.petId ?? 0);
  const [groomerId, setGroomerId] = useState(appointment?.groomerId ?? data.users.find((user) => user.role === "groomer")?.id ?? 0);
  const [serviceId, setServiceId] = useState(appointment?.serviceIds[0] ?? data.services.find((service) => !service.additional)?.id ?? 0);
  const [date, setDate] = useState(appointment ? dateInGuatemala(appointment.scheduledStart) : initialDate);
  const [time, setTime] = useState(appointment ? new Date(appointment.scheduledStart).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "America/Guatemala" }) : initialTime);
  const [source, setSource] = useState(sourceValues[appointment?.source ?? "walk_in"]);
  const [message, setMessage] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [confirmingCancellation, setConfirmingCancellation] = useState(false);
  const cancellationPending = useRef(false);
  const appointmentDetails = appointment && getAppointmentDetails(data, appointment);
  const appointmentSummary = appointmentDetails && `${appointmentDetails.pet?.name ?? "Mascota no disponible"} · ${appointmentDetails.branch?.name ?? "Sucursal no disponible"}`;
  const primaryServices = data.services.filter((service) => !service.additional);

  const selectedService = primaryServices.find((service) => service.id === serviceId) ?? primaryServices[0];
  const selectedPet = availablePets.find((pet) => pet.id === petId);
  const selectedCustomer = availableCustomers.find((customer) => customer.id === selectedPet?.customerId);
  const selectedBranch = data.branches.find((branch) => branch.id === branchId) ?? data.branches[0];
  const groomers = data.users.filter((user) => user.role === "groomer" && user.branchIds.includes(branchId));
  const petOptions = availablePets.map((pet) => {
    const customer = availableCustomers.find((item) => item.id === pet.customerId);
    return { value: pet.id, label: `${pet.name} · ${customer?.name ?? "Sin cliente"} · ${customer?.phone ?? ""}` };
  });

  async function searchPets(query: string) {
    const result = await searchCitaMascotas(query);
    if (result.error) return [];
    const sizeById = new Map((data.sizes ?? []).map((size) => [size.id, size.name]));
    const foundPets = result.pets.map((pet) => mapPet(pet, sizeById));
    const foundCustomers = result.customers.map(mapCustomer);
    setAvailablePets((current) => [...current, ...foundPets.filter((pet) => !current.some((item) => item.id === pet.id))]);
    setAvailableCustomers((current) => [...current, ...foundCustomers.filter((customer) => !current.some((item) => item.id === customer.id))]);
    return foundPets.map((pet) => {
      const customer = foundCustomers.find((item) => item.id === pet.customerId);
      return { value: pet.id, label: `${pet.name} · ${customer?.name ?? "Sin cliente"} · ${customer?.phone ?? ""}` };
    });
  }

  const durationForService = (id: number) => data.services.find((service) => service.id === id)?.generalDurationMinutes ?? data.serviceDurations?.find((item) => item.serviceId === id && item.species === selectedPet?.species && item.size === selectedPet?.size)?.minutes ?? 30;
  const selectedDuration = durationForService(serviceId);
  const startIso = `${date}T${time}:00-06:00`;
  const [hours, minutes] = time.split(":").map(Number);
  const endTotalMinutes = hours * 60 + minutes + selectedDuration;
  const endHours = String(Math.floor(endTotalMinutes / 60) % 24).padStart(2, "0");
  const endMinutes = String(endTotalMinutes % 60).padStart(2, "0");
  const endIso = `${date}T${endHours}:${endMinutes}:00-06:00`;

  const hasConflict = hasGroomerConflict(data.appointments, {
    id: appointment?.id,
    groomerId,
    scheduledStart: startIso,
    scheduledEnd: endIso
  });

  const reminder = buildReminderMessage({
    customerName: selectedCustomer?.name.split(" ")[0] ?? "cliente",
    petName: selectedPet?.name ?? "mascota",
    branchName: selectedBranch?.name ?? "sucursal",
    appointmentStart: startIso,
    serviceNames: selectedService ? [selectedService.name] : []
  });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setMessage("");
    const formData = new FormData(event.currentTarget);
    const result = appointment ? await updateCita(formData) : await createCita(formData);
    setIsPending(false);
    if (result.error) return setMessage(result.error);
    onSaved?.("saved");
  }

  async function remove() {
    if (!appointment || !window.confirm("¿Deseas desactivar esta cita?")) return;
    const formData = new FormData();
    formData.set("id", String(appointment.id));
    setIsPending(true);
    const result = await deleteCita(formData);
    setIsPending(false);
    if (result.error) return setMessage(result.error);
    onSaved?.("saved");
  }

  async function cancel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment || cancellationPending.current) return;
    const dialog = event.currentTarget.closest("dialog");
    const formData = new FormData(event.currentTarget);
    const reason = String(formData.get("motivo") ?? "").trim();
    if (!reason) return setMessage("Escribe un motivo para cancelar la cita.");
    formData.set("cita_id", String(appointment.id));
    formData.set("motivo", reason);
    cancellationPending.current = true;
    setIsPending(true);
    setMessage("");
    const result = await cancelCita(formData).catch(() => ({ error: "No se pudo cancelar la cita." }));
    if (result.error) {
      cancellationPending.current = false;
      setIsPending(false);
      setMessage(result.error);
      return;
    }
    dialog?.close();
    onSaved?.("cancelled");
  }

  if (confirmingCancellation) {
    return (
      <form noValidate onSubmit={cancel}>
        <h2 className="text-xl font-semibold text-ink">Cancelar cita</h2>
        <p className="mt-1 text-sm text-slate-600">{appointmentSummary}</p>
        <Label className="mt-4 grid gap-2">
          Motivo de cancelación
          <Textarea autoFocus disabled={isPending} name="motivo" placeholder="Ej. Cita duplicada" required />
        </Label>
        {message && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{message}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button className="border-amber-200 text-amber-800 hover:bg-amber-50" disabled={isPending} type="submit" variant="outline">
            {isPending ? "Cancelando…" : "Confirmar cancelación"}
          </Button>
          <Button disabled={isPending} type="button" variant="ghost" onClick={() => {
            setConfirmingCancellation(false);
            setMessage("");
          }}>Volver</Button>
        </div>
      </form>
    );
  }

  return (
    <form id="agenda" className="rounded-lg bg-white [&_select]:min-w-0 touch:[&_select]:min-h-11 touch:[&_select]:text-base" onSubmit={submit}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink">{appointment ? "Editar cita" : "Nueva cita"}</h2>
          <p className="text-sm text-slate-500">{appointmentSummary ?? "Registra la cita y su canal de origen."}</p>
        </div>
        {appointment && canTransitionStatus(appointment.status, "cancelled") ? (
          <Button className="border-amber-200 text-amber-800 hover:bg-amber-50" disabled={isPending} type="button" variant="outline" onClick={() => {
            setMessage("");
            setConfirmingCancellation(true);
          }}>Cancelar cita</Button>
        ) : <CalendarPlus className="h-5 w-5 text-jade" aria-hidden="true" />}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Sucursal
          <select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={branchId} onChange={(event) => {
            const nextBranchId = Number(event.target.value);
            setBranchId(nextBranchId);
            setGroomerId(data.users.find((user) => user.role === "groomer" && user.branchIds.includes(nextBranchId))?.id ?? 0);
          }}>
            {data.branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Mascota
          <SearchableSelect options={petOptions} value={petId || null} onChange={(value) => setPetId(value ?? 0)} onSearch={searchPets} placeholder="Buscar mascota, dueño o teléfono" />
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Groomer
          <select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={groomerId} onChange={(event) => setGroomerId(Number(event.target.value))}>
            {groomers.map((groomer) => (
              <option key={groomer.id} value={groomer.id}>{groomer.name}</option>
            ))}
          </select>
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Servicio
          <select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={serviceId} onChange={(event) => setServiceId(Number(event.target.value))}>
            {primaryServices.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} · {durationForService(service.id)} min
              </option>
            ))}
          </select>
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Fecha
          <Input className="mt-0" name="fecha" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700">
          Hora
          <Input className="mt-0" name="hora" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </Label>
        <Label className="grid gap-1 text-sm font-medium text-slate-700 md:col-span-2">
          Origen
          <select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" name="origen" value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="presencial">Mostrador</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="telefono">Telefono</option>
            <option value="google">Google</option>
            <option value="pauta_whatsapp">Pauta WhatsApp</option>
            <option value="pauta_instagram">Pauta Instagram</option>
            <option value="servicio_domicilio">Servicio a domicilio</option>
          </select>
        </Label>
      </div>

      <div className={`mt-5 rounded-lg border p-3 text-sm ${hasConflict ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
        <div className="flex items-center gap-2 font-semibold">
          {hasConflict ? <AlertTriangle className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          {hasConflict ? "Conflicto de agenda detectado" : "Horario disponible para este groomer"}
        </div>
      </div>

      <div className="mt-5 rounded-lg bg-ink p-4 text-white">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Wand2 className="h-4 w-4 text-brand-gold" aria-hidden="true" />
          Mensaje WhatsApp sugerido
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-100">{reminder}</p>
        <p className="mt-2 text-sm text-slate-300">Teléfono del cliente: {selectedCustomer?.phone || "Sin teléfono"}</p>
      </div>
      <input name="id" type="hidden" value={appointment?.id ?? ""} readOnly />
      <input name="sucursal_id" type="hidden" value={branchId} readOnly />
      <input name="mascota_id" type="hidden" value={petId} readOnly />
      <input name="peluquero_id" type="hidden" value={groomerId} readOnly />
      <input name="servicio_id" type="hidden" value={serviceId} readOnly />
      <input name="estado" type="hidden" value={appointment?.status === "cancelled" ? "cancelada" : appointment?.status === "no_show" ? "no_asistio" : ["completed", "in_progress", "checked_in"].includes(appointment?.status ?? "") ? "atendida" : "programada"} readOnly />
      <input name="fin_programado" type="hidden" value={endIso} readOnly />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button className="bg-jade text-white hover:bg-jade/90" disabled={isPending} type="submit">{isPending ? "Guardando..." : appointment ? "Guardar cambios" : "Crear cita"}</Button>
        {appointment && <Button className="border-red-200 text-red-700 hover:bg-red-50" disabled={isPending} type="button" variant="outline" onClick={remove}>Desactivar</Button>}
      </div>
      {message && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{message}</p>}
    </form>
  );
}
