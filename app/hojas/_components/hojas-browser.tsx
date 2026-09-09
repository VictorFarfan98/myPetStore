"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardCheck, LoaderCircle, X } from "lucide-react";
import type { AppData, AppointmentStatus } from "@/lib/domain/types";
import { todayInGuatemala } from "@/lib/domain/date-time";
import { cancelCita } from "@/app/agenda/actions";
import { loadHojaPhotos } from "../service-record-actions";
import { CompletionForm } from "./completion-form";
import { PaymentEditor } from "./payment-editor";
import { RatingModal } from "./rating-modal";
import { ServiceSheetForm } from "./service-sheet-form";

function hojaState(value?: string) {
  switch (value) {
    case "completado": return { label: "Completada", className: "bg-emerald-50 text-emerald-700" };
    case "en_progreso": return { label: "En progreso", className: "bg-amber-50 text-amber-800" };
    case "cancelado": return { label: "Cancelada", className: "bg-rose-50 text-rose-700" };
    default: return { label: value || "Sin estado", className: "bg-slate-100 text-slate-700" };
  }
}


export function HojasBrowser({
  data,
  initialView,
  initialDate,
  initialBranchId,
  historyPage,
  historyPageSize
}: {
  data: AppData;
  initialView: "today" | "history";
  initialDate: string;
  initialBranchId: number | null;
  historyPage: number;
  historyPageSize: number;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [completionOpenId, setCompletionOpenId] = useState<number | null>(null);
  const [paymentOpenId, setPaymentOpenId] = useState<number | null>(null);
  const [savedMessage, setSavedMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [appointmentActionId, setAppointmentActionId] = useState<number | null>(null);
  const [rating, setRating] = useState<{ recordId: number; groomerName: string } | null>(null);
  const [photosByRecord, setPhotosByRecord] = useState<Record<number, { intakePhotoUrls: string[]; completionPhotoUrls: string[] }>>({});
  const [loadingPhotoRecordId, setLoadingPhotoRecordId] = useState<number | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const [view, setView] = useState<"today" | "history">(initialView);
  const today = todayInGuatemala();
  const [selectedDate, setSelectedDate] = useState(initialDate || today);
  const [status, setStatus] = useState<AppointmentStatus | "all">("all");
  const [query, setQuery] = useState("");
  const onlyBranch = data.branches.length === 1 ? data.branches[0] : undefined;
  const [branchId, setBranchId] = useState<number | "all">(initialBranchId ?? onlyBranch?.id ?? "all");
  const isWorker = data.currentUserRole === "groomer" || data.currentUserRole === "driver";
  const canManagePayments = ["administrador", "propietario", "encargado"].includes(data.currentUserRole ?? "");
  const router = useRouter();
  const refreshPage = () => startRefresh(() => router.refresh());
  const appointmentDate = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
  const recordsByAppointment = useMemo(() => new Map(data.groomingRecords.map((record) => [record.appointmentId, record])), [data.groomingRecords]);
  useEffect(() => {
    const appointmentId = openId ?? completionOpenId;
    const record = appointmentId ? recordsByAppointment.get(appointmentId) : undefined;
    if (!record || photosByRecord[record.id]) return;
    let active = true;
    void loadHojaPhotos(record.id).then((result) => {
      if (!active) return;
      setLoadingPhotoRecordId(null);
      if (result.error) return setActionError(result.error);
      setPhotosByRecord((current) => ({
        ...current,
        [record.id]: {
          intakePhotoUrls: result.photos.filter((photo) => photo.moment === "ingreso").map((photo) => photo.url),
          completionPhotoUrls: result.photos.filter((photo) => photo.moment === "egreso").map((photo) => photo.url)
        }
      }));
    });
    return () => { active = false; };
  }, [completionOpenId, openId, photosByRecord, recordsByAppointment]);
  const appointments = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return data.appointments.filter((appointment) => {
      const record = recordsByAppointment.get(appointment.id);
      const pet = data.pets.find((item) => item.id === appointment.petId);
      const customer = data.customers.find((item) => item.id === pet?.customerId);
      if (view === "today" && appointmentDate(appointment.scheduledStart) !== selectedDate) return false;
      if (view === "history" && !record) return false;
      if (branchId !== "all" && appointment.branchId !== branchId) return false;
      if (status !== "all" && appointment.status !== status) return false;
      return !normalizedQuery || `${pet?.name ?? ""} ${customer?.name ?? ""}`.toLocaleLowerCase().includes(normalizedQuery);
    });
  }, [branchId, data, query, recordsByAppointment, selectedDate, status, view]);
  const totalPages = Math.max(1, Math.ceil((data.groomingRecordsTotal ?? 0) / historyPageSize));
  const changeView = (nextView: "today" | "history") => {
    setView(nextView);
    setStatus("all");
    setQuery("");
    const branch = branchId === "all" ? "" : `&sucursal_id=${branchId}`;
    router.push(nextView === "history" ? `/hojas?view=history&page=1${branch}` : `/hojas?fecha=${selectedDate}${branch}`);
  };
  const changeBranch = (value: string) => {
    const nextBranchId = value === "all" ? "all" : Number(value);
    setBranchId(nextBranchId);
    router.push(view === "history" ? `/hojas?view=history&page=1${nextBranchId === "all" ? "" : `&sucursal_id=${nextBranchId}`}` : `/hojas?fecha=${selectedDate}${nextBranchId === "all" ? "" : `&sucursal_id=${nextBranchId}`}`);
  };
  const changeDate = (date: string) => {
    if (!date) return;
    setSelectedDate(date);
    router.push(`/hojas?fecha=${date}${branchId === "all" ? "" : `&sucursal_id=${branchId}`}`);
  };
  async function cancelAppointment(appointmentId: number) {
    const reason = window.prompt("Indica el motivo de la cancelación:");
    if (reason === null) return;
    if (!reason.trim()) return setActionError("Escribe un motivo para cancelar la cita.");
    const form = new FormData();
    form.set("cita_id", String(appointmentId));
    form.set("motivo", reason);
    setAppointmentActionId(appointmentId); setActionError("");
    setOpenId(null); setCompletionOpenId(null); setPaymentOpenId(null);
    const result = await cancelCita(form);
    setAppointmentActionId(null);
    if (result.error) return setActionError(result.error);
    setSavedMessage("La cita se canceló correctamente.");
    router.refresh();
  }
  return <div>
    {isRefreshing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/60" role="status" aria-live="polite"><div className="flex items-center gap-3 rounded-lg bg-white px-5 py-4 text-sm font-semibold text-slate-700 shadow-lg"><LoaderCircle className="h-5 w-5 animate-spin text-jade" aria-hidden="true" />Actualizando la hoja…</div></div>}
    {rating && <RatingModal recordId={rating.recordId} groomerName={rating.groomerName} onClose={() => { setRating(null); setSavedMessage("La hoja de servicio se guardó correctamente."); }} />}
    {savedMessage && <div className="mb-5 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-sm" role="status" aria-live="polite"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><p className="flex-1 text-sm font-semibold">{savedMessage}</p><button type="button" onClick={() => setSavedMessage("")} className="focus-ring rounded p-1" aria-label="Cerrar confirmación"><X className="h-4 w-4" aria-hidden="true" /></button></div>}
    {actionError && <div className="mb-5 flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900 shadow-sm" role="alert"><p className="flex-1 text-sm font-semibold">{actionError}</p><button type="button" onClick={() => setActionError("")} className="focus-ring rounded p-1" aria-label="Cerrar error"><X className="h-4 w-4" aria-hidden="true" /></button></div>}
    <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4 shadow-panel">
      <div className="flex flex-wrap gap-2"><button className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${view === "today" ? "bg-jade text-white" : "border border-slate-300 text-slate-700"}`} onClick={() => changeView("today")} type="button">Hojas por fecha</button><button className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${view === "history" ? "bg-jade text-white" : "border border-slate-300 text-slate-700"}`} onClick={() => changeView("history")} type="button">Historial</button></div>
      <div className={`mt-3 grid gap-3 ${view === "today" ? "md:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_12rem]" : "md:grid-cols-[1fr_12rem_12rem]"}`}><label className="grid gap-1 text-sm font-medium text-slate-700">Buscar mascota o cliente<input className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej. Frida" /></label>{view === "today" && <label className="grid gap-1 text-sm font-medium text-slate-700">Fecha<input className="focus-ring rounded-lg border border-slate-300 px-3 py-2" type="date" min={today} value={selectedDate} onChange={(event) => changeDate(event.target.value)} /></label>}<label className="grid gap-1 text-sm font-medium text-slate-700">Sucursal<select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={branchId} disabled={Boolean(onlyBranch)} onChange={(event) => changeBranch(event.target.value)}><option value="all">Todas</option>{data.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label className="grid gap-1 text-sm font-medium text-slate-700">Estado<select className="focus-ring rounded-lg border border-slate-300 px-3 py-2" value={status} onChange={(event) => setStatus(event.target.value as AppointmentStatus | "all")}><option value="all">Todos</option><option value="scheduled">Programadas</option><option value="confirmed">Confirmadas</option><option value="checked_in">Recibidas</option><option value="in_progress">En progreso</option><option value="completed">Completadas</option><option value="cancelled">Canceladas</option><option value="no_show">No asistió</option></select></label></div>
      <p className="mt-3 text-sm text-slate-500">{view === "today" ? `${appointments.length} cita${appointments.length === 1 ? "" : "s"} ${selectedDate === today ? "para hoy" : "para la fecha seleccionada"}.` : `Página ${historyPage} de ${totalPages} · ${data.groomingRecordsTotal ?? 0} hojas registradas.`}</p>
    </div>
    <div className="space-y-4">{appointments.map((appointment) => {
      const record = recordsByAppointment.get(appointment.id);
      const loadedPhotos = record ? photosByRecord[record.id] : undefined;
      const recordWithPhotos = record && loadedPhotos ? { ...record, ...loadedPhotos } : record;
      const photosLoading = Boolean(record && loadingPhotoRecordId === record.id);
      const pet = data.pets.find((item) => item.id === appointment.petId);
      const customer = data.customers.find((item) => item.id === pet?.customerId);
      const cancelled = appointment.status === "cancelled";
      const state = cancelled ? hojaState("cancelado") : hojaState(record?.outcome);
      const readyForPayment = Boolean(record?.intakeSignatureImageUrl && record.completionSignatureImageUrl);
      const editable = !cancelled && (!record || (record.outcome === "en_progreso" && !readyForPayment));
      const canComplete = !cancelled && Boolean(record && record.outcome === "en_progreso" && !readyForPayment);
      const canRegisterPayment = canManagePayments && !cancelled && readyForPayment;
      const canCancel = !isWorker && !["cancelled", "completed", "in_progress", "checked_in", "no_show"].includes(appointment.status);
      const actionPending = appointmentActionId === appointment.id;
      const onSaved = (result: { completed?: boolean; recordId?: number; groomerId?: number }) => {
        setOpenId(null); setCompletionOpenId(null);
        if (record) setPhotosByRecord((current) => { const next = { ...current }; delete next[record.id]; return next; });
        if (result.completed && data.ratingsEnabled !== false && result.recordId) {
          setRating({ recordId: result.recordId, groomerName: data.users.find((user) => user.role === "groomer" && user.id === result.groomerId)?.name ?? "el groomer" });
        } else setSavedMessage("La hoja de servicio se guardó correctamente.");
      };
      return <article key={appointment.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-panel"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-jade" /><h2 className="text-xl font-semibold text-ink">{pet?.name}</h2></div><p className="mt-1 text-sm text-slate-500">{customer?.name} · {new Date(appointment.scheduledStart).toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guatemala" })}</p><p className="mt-1 text-sm text-slate-600">{record ? `Hoja #${record.id}` : "Hoja pendiente de ingreso"} <span className={`ml-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${state.className}`}>{cancelled ? state.label : record ? state.label : "Pendiente"}</span></p></div><div className="flex flex-wrap gap-2">{canRegisterPayment && <button onClick={() => { setPaymentOpenId(paymentOpenId === appointment.id ? null : appointment.id); setOpenId(null); setCompletionOpenId(null); }} className="focus-ring rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800" type="button">{paymentOpenId === appointment.id ? "Cerrar pagos" : "Registrar pagos"}</button>}{editable ? <button onClick={() => { setLoadingPhotoRecordId(record && !photosByRecord[record.id] ? record.id : null); setOpenId(openId === appointment.id ? null : appointment.id); setPaymentOpenId(null); setCompletionOpenId(null); }} className="focus-ring rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" type="button">{openId === appointment.id ? "Cerrar" : record ? "Editar hoja" : "Llenar hoja"}</button> : <span className={`rounded-lg px-3 py-2 text-sm font-semibold ${state.className}`}>{state.label}</span>}{canComplete && <button onClick={() => { setLoadingPhotoRecordId(record && !photosByRecord[record.id] ? record.id : null); setCompletionOpenId(completionOpenId === appointment.id ? null : appointment.id); setOpenId(null); setPaymentOpenId(null); }} className="focus-ring rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-800" type="button">{completionOpenId === appointment.id ? "Cerrar" : "Completar servicio"}</button>}{canCancel && <button type="button" disabled={actionPending} onClick={() => void cancelAppointment(appointment.id)} className="focus-ring inline-flex items-center gap-2 rounded-lg border border-amber-200 px-3 py-2 text-sm font-semibold text-amber-800">{actionPending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{actionPending ? "Procesando..." : "Cancelar cita"}</button>}</div></div>{canRegisterPayment && paymentOpenId === appointment.id && record && <PaymentEditor data={data} record={record} totalAmount={record.finalAmount} methods={data.paymentMethods ?? []} payments={data.payments ?? []} onClose={() => setPaymentOpenId(null)} onRefresh={refreshPage} />}{openId === appointment.id && editable && <ServiceSheetForm data={data} appointmentId={appointment.id} record={recordWithPhotos} photosLoading={photosLoading} canDelete={!isWorker} onClose={() => setOpenId(null)} onSaved={onSaved} onRefresh={refreshPage} />}{completionOpenId === appointment.id && canComplete && record && <CompletionForm data={data} appointmentId={appointment.id} record={recordWithPhotos ?? record} photosLoading={photosLoading} onClose={() => setCompletionOpenId(null)} onSaved={onSaved} onRefresh={refreshPage} />}</article>;
    })}</div>
    {!appointments.length && <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">No hay hojas para los filtros seleccionados.</div>}
    {view === "history" && totalPages > 1 && <div className="mt-5 flex items-center justify-between"><button className="focus-ring rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40" disabled={historyPage <= 1} onClick={() => router.push(`/hojas?view=history&page=${historyPage - 1}${branchId === "all" ? "" : `&sucursal_id=${branchId}`}`)} type="button">Anterior</button><span className="text-sm text-slate-500">Página {historyPage} de {totalPages}</span><button className="focus-ring rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40" disabled={historyPage >= totalPages} onClick={() => router.push(`/hojas?view=history&page=${historyPage + 1}${branchId === "all" ? "" : `&sucursal_id=${branchId}`}`)} type="button">Siguiente</button></div>}
  </div>;
}
