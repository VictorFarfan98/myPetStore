import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AppData, Appointment, GroomingRecord } from "@/lib/domain/types";

const mocks = vi.hoisted(() => ({
  createCita: vi.fn(),
  updateCita: vi.fn(),
  saveHoja: vi.fn(),
  deleteHoja: vi.fn(),
  uploadServicePhotos: vi.fn(),
  savePayments: vi.fn(),
  getCouponName: vi.fn(),
  router: { refresh: vi.fn(), push: vi.fn() }
}));

vi.mock("./agenda/actions", () => ({
  cancelCita: vi.fn(),
  createCita: mocks.createCita,
  deleteCita: mocks.deleteHoja,
  updateCita: mocks.updateCita
}));
vi.mock("./hojas/service-record-actions", () => ({ deleteHoja: mocks.deleteHoja, saveHoja: mocks.saveHoja }));
vi.mock("./hojas/actions", () => ({ getCouponName: mocks.getCouponName, savePayments: mocks.savePayments }));
vi.mock("@/lib/infrastructure/storage", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/infrastructure/storage")>(),
  uploadServicePhotos: mocks.uploadServicePhotos
}));
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }));
vi.mock("react-big-calendar", () => {
  const Calendar = (props: Record<string, unknown>) => {
    const events = (props.events as Array<{ title: string }> | undefined) ?? [];
    return (
      <div data-selectable={String(props.selectable)} data-testid="calendar">
        {events.map((event) => <span key={event.title}>{event.title}</span>)}
      </div>
    );
  };
  return { Calendar, dateFnsLocalizer: () => ({}) };
});
vi.mock("./hojas/_components/signature-pad", () => {
  const SignaturePad = (props: Record<string, unknown>) => {
    const name = String(props.name);
    const label = String(props.label);
    const defaultValue = String(props.defaultValue ?? "");
    return (
      <label htmlFor={name}>
        {label}
        <input
          id={name}
          aria-label={label}
          name={name}
          required={Boolean(props.required)}
          value={defaultValue}
          onChange={(event) => (props.onValidityChange as ((valid: boolean) => void) | undefined)?.(Boolean(event.target.value))}
        />
      </label>
    );
  };
  return { SignaturePad };
});

import { AgendaCalendar } from "./agenda/_components/agenda-calendar";
import { ScheduleForm } from "./agenda/_components/schedule-form";
import { PaymentEditor } from "./hojas/_components/payment-editor";
import { ServiceSheetForm } from "./hojas/_components/service-sheet-form";

function makeData(role: AppData["currentUserRole"] = "administrador", appointments: AppData["appointments"] = []): AppData {
  return {
    currentUserRole: role,
    branches: [
      { id: 1, name: "Zona 10", address: "Guatemala", phone: "+50220000001", active: true },
      { id: 2, name: "Zona 15", address: "Guatemala", phone: "+50220000002", active: true }
    ],
    users: [
      { id: 2, name: "Ana Groomer", email: "ana@petstore.gt", phone: "+50220000002", role: "groomer", branchIds: [1], active: true },
      { id: 3, name: "Luis Groomer", email: "luis@petstore.gt", phone: "+50220000003", role: "groomer", branchIds: [2], active: true }
    ],
    customers: [{ id: 5, name: "María López", phone: "+50255555555", email: "maria@petstore.gt", whatsappOptIn: true, notes: "" }],
    pets: [{ id: 8, customerId: 5, name: "Firulais", species: "perro", breed: "Criollo", size: "pequeno", healthNotes: "", behaviorNotes: "" }],
    sizes: [{ id: 4, name: "Pequeño", species: "perro" }],
    services: [{ id: 9, name: "Baño", estimatedDurationMinutes: 60, generalDurationMinutes: 60, active: true }],
    serviceDurations: [{ serviceId: 9, species: "perro", size: "pequeno", minutes: 60, price: "75.00" }],
    paymentMethods: [{ id: 1, name: "Efectivo" }, { id: 2, name: "Tarjeta" }],
    payments: [],
    appointments,
    groomingRecords: [],
    reminderLogs: []
  };
}

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 11,
    branchId: 1,
    petId: 8,
    groomerId: 2,
    serviceIds: [9],
    scheduledStart: "2026-09-10T09:30:00-06:00",
    scheduledEnd: "2026-09-10T10:30:00-06:00",
    status: "scheduled",
    source: "whatsapp",
    notes: "Llega temprano",
    createdById: 1,
    ...overrides
  };
}

function record(overrides: Partial<GroomingRecord> = {}): GroomingRecord {
  return {
    id: 42,
    appointmentId: 11,
    serviceId: 9,
    groomerId: 2,
    sizeId: 4,
    groomerNotes: "",
    outcome: "en_progreso",
    satisfactionNotes: "",
    intakePhotoUrls: [],
    completionPhotoUrls: [],
    intakePhotoPaths: [],
    completionPhotoPaths: [],
    ...overrides
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.stubGlobal("File", window.File);
  mocks.createCita.mockResolvedValue({ ok: true });
  mocks.updateCita.mockResolvedValue({ ok: true });
  mocks.saveHoja.mockResolvedValue({ ok: true, recordId: 42 });
  mocks.uploadServicePhotos.mockResolvedValue(["services/11/ingreso/entrada.jpg"]);
  mocks.savePayments.mockResolvedValue({ ok: true });
  mocks.getCouponName.mockResolvedValue({ name: "Sin cupón" });
});

describe("flujos de agenda", () => {
  it("crea una cita y envía los valores accesibles del formulario", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    render(<ScheduleForm data={makeData()} initialDate="2026-09-10" initialTime="09:30" onSaved={onSaved} />);

    await user.selectOptions(screen.getByLabelText("Servicio"), "9");
    await user.selectOptions(screen.getByLabelText("Origen"), "whatsapp");
    await user.click(screen.getByRole("combobox", { name: "Mascota" }));
    await user.click(screen.getByRole("option", { name: "Firulais · María López · +50255555555" }));
    await user.click(screen.getByRole("button", { name: "Crear cita" }));

    await waitFor(() => expect(mocks.createCita).toHaveBeenCalledOnce());
    const submitted = mocks.createCita.mock.calls[0][0] as FormData;
    expect(Object.fromEntries(submitted.entries())).toEqual(expect.objectContaining({
      sucursal_id: "1",
      mascota_id: "8",
      peluquero_id: "2",
      servicio_id: "9",
      fecha: "2026-09-10",
      hora: "09:30",
      origen: "whatsapp",
      fin_programado: "2026-09-10T10:30:00-06:00"
    }));
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("edita una cita y conserva su estado en los valores enviados", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    render(<ScheduleForm data={makeData("administrador", [appointment()])} appointment={appointment()} onSaved={onSaved} />);

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(mocks.updateCita).toHaveBeenCalledOnce());
    const submitted = mocks.updateCita.mock.calls[0][0] as FormData;
    expect(Object.fromEntries(submitted.entries())).toEqual(expect.objectContaining({
      id: "11",
      estado: "programada",
      origen: "whatsapp",
      fin_programado: "2026-09-10T10:30:00-06:00"
    }));
    expect(onSaved).toHaveBeenCalledOnce();
  });
});

describe("agenda operativa", () => {
  it("permite agendar y seleccionar citas de la sucursal para un groomer", () => {
    const ownAppointment = appointment({ id: 11, groomerId: 2 });
    const otherAppointment = appointment({ id: 12, petId: 8, groomerId: 3 });
    render(<AgendaCalendar data={makeData("groomer", [ownAppointment, otherAppointment])} />);

    expect(screen.getByRole("button", { name: "Agendar cita" })).toBeInTheDocument();
    const calendar = screen.getByTestId("calendar");
    expect(calendar).toHaveAttribute("data-selectable", "true");
    expect(within(calendar).getByText("Firulais · Ana Groomer · Zona 10 · Baño")).toBeInTheDocument();
    expect(within(calendar).getByText("Firulais · Luis Groomer · Zona 10 · Baño")).toBeInTheDocument();
  });
});

describe("hoja de servicio", () => {
  it("previsualiza fotos de varias selecciones y guarda las que quedan", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onRefresh = vi.fn();
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = vi.fn()
        .mockReturnValueOnce("blob:frente")
        .mockReturnValueOnce("blob:descartada")
        .mockReturnValueOnce("blob:perfil");
      static revokeObjectURL = vi.fn();
    });
    const front = new window.File(["photo"], "frente.png", { type: "image/png" });
    const discarded = new window.File(["photo"], "descartada.png", { type: "image/png" });
    const side = new window.File(["photo"], "perfil.png", { type: "image/png" });
    const paths = ["services/11/ingreso/frente.png", "services/11/ingreso/perfil.png"];
    mocks.uploadServicePhotos.mockResolvedValueOnce(paths);
    render(<ServiceSheetForm data={makeData("administrador", [appointment()])} appointmentId={11} record={record({ intakeSignatureImageUrl: "firma-ingreso" })} canDelete={false} onClose={vi.fn()} onSaved={onSaved} onRefresh={onRefresh} />);

    const intakeNotes = screen.getByLabelText("Observaciones de ingreso");
    await user.clear(intakeNotes);
    await user.type(intakeNotes, "Usar shampoo suave");
    await user.upload(screen.getByLabelText("Agregar fotos de ingreso"), [front, discarded]);
    await user.upload(screen.getByLabelText("Tomar foto de ingreso"), side);
    const previews = within(screen.getByRole("region", { name: "Fotos por guardar" }));
    expect(previews.getAllByRole("img")).toHaveLength(3);
    await user.click(previews.getByRole("button", { name: "Quitar foto 2" }));
    expect(previews.getAllByRole("img")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(mocks.saveHoja).toHaveBeenCalledOnce());
    expect(mocks.uploadServicePhotos).toHaveBeenCalledWith([front, side], 11, "ingreso");
    const submitted = mocks.saveHoja.mock.calls[0][0] as FormData;
    expect(Object.fromEntries(submitted.entries())).toEqual(expect.objectContaining({
      cita_id: "11",
      registro_id: "42",
      servicio_id: "9",
      peluquero_id: "2",
      tamano_id: "4",
      firma_ingreso_url: "firma-ingreso",
      observaciones_ingreso: "Usar shampoo suave"
    }));
    expect(submitted.getAll("foto_ingreso_path")).toEqual(paths);
    expect(onSaved).toHaveBeenCalledWith({ ok: true, recordId: 42 });
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("bloquea el ingreso sin firma y no sube fotos ni guarda", async () => {
    const form = render(<ServiceSheetForm data={makeData("administrador", [appointment()])} appointmentId={11} canDelete={false} onClose={vi.fn()} onSaved={vi.fn()} onRefresh={vi.fn()} />).container.querySelector("form");

    expect(screen.getByRole("button", { name: "Crear y guardar hoja" })).toBeDisabled();
    fireEvent.submit(form!);

    expect(await screen.findByRole("alert")).toHaveTextContent("Agrega la firma de ingreso antes de guardar la hoja.");
    expect(mocks.uploadServicePhotos).not.toHaveBeenCalled();
    expect(mocks.saveHoja).not.toHaveBeenCalled();
  });
});

describe("pagos", () => {
  it("habilita y guarda pagos cuando igualan el total del servicio", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onRefresh = vi.fn();
    render(<PaymentEditor data={makeData()} record={record({ finalAmount: "50.00" })} totalAmount="50.00" methods={makeData().paymentMethods!} payments={[]} onClose={onClose} onRefresh={onRefresh} />);

    const saveButton = screen.getByRole("button", { name: "Guardar pagos" });
    expect(saveButton).toBeDisabled();
    await user.type(screen.getByLabelText("Efectivo"), "30");
    await user.type(screen.getByLabelText("Tarjeta"), "20");
    expect(saveButton).toBeEnabled();
    await user.click(saveButton);

    await waitFor(() => expect(mocks.savePayments).toHaveBeenCalledOnce());
    const submitted = mocks.savePayments.mock.calls[0][0] as FormData;
    expect(Object.fromEntries(submitted.entries())).toEqual({ registro_servicio_id: "42", pago_1: "30", pago_2: "20" });
    expect(onClose).toHaveBeenCalledOnce();
    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
