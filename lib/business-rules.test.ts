import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getRecord: vi.fn(),
  replacePayments: vi.fn(),
  startRecord: vi.fn(),
  updateRecord: vi.fn(),
  replaceAdditionalServices: vi.fn(),
  addPhotos: vi.fn(),
  applyPromotion: vi.fn(),
  deleteRecord: vi.fn(),
  zeroPayment: vi.fn(),
  revalidatePath: vi.fn(),
  getCouponName: vi.fn(),
  listCoupons: vi.fn(),
  sendEmail: vi.fn()
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./rpc/registros_servicio", () => ({
  registrosServicioObtenerPorId: mocks.getRecord,
  registrosServicioIniciar: mocks.startRecord,
  registrosServicioActualizar: mocks.updateRecord,
  registrosServicioAdicionalesReemplazar: mocks.replaceAdditionalServices,
  registrosServicioFotosAgregar: mocks.addPhotos,
  registrosServicioPromocionAplicar: mocks.applyPromotion,
  registrosServicioEliminar: mocks.deleteRecord
}));
vi.mock("./rpc/pagos", () => ({
  pagosReemplazarLista: mocks.replacePayments,
  pagosRegistrarCeroAutomatico: mocks.zeroPayment
}));
vi.mock("./rpc/cupones", () => ({
  cuponesObtenerPorId: mocks.getCouponName,
  cuponesListarPorCliente: mocks.listCoupons
}));
vi.mock("./email/delivery", () => ({ sendNewServiceCompletedEmail: mocks.sendEmail }));

import {
  canTransitionStatus
} from "./domain/appointment-rules";
import { hasGroomerConflict } from "../app/agenda/_lib/appointment-rules";
import { buildReminderMessage } from "../app/agenda/_lib/reminder-formatting";
import { savePayments } from "../app/hojas/actions";
import { saveHoja } from "../app/hojas/service-record-actions";
import { getCompletedByBranch, getCompletedByGroomer } from "./domain/reports";

const appData = {
  branches: [
    { id: 1, name: "Sucursal Zona 10", address: "Guatemala", phone: "+50220000001", active: true }
  ],
  users: [
    {
      id: 3,
      name: "Luis Gomez",
      email: "luis@petstore.gt",
      phone: "+50220000004",
      role: "groomer" as const,
      branchIds: [1],
      active: true,
      calendarColor: "#0F766E"
    }
  ],
  customers: [{ id: 1, name: "Valeria Castillo", phone: "+50255555555", email: "", whatsappOptIn: true, notes: "" }],
  pets: [
    {
      id: 1,
      customerId: 1,
      name: "Luna",
      species: "perro" as const,
      breed: "Poodle",
      size: "mediano" as const,
      healthNotes: "",
      behaviorNotes: ""
    }
  ],
  services: [{ id: 2, name: "Grooming completo", estimatedDurationMinutes: 120, active: true }],
  appointments: [
    {
      id: 1,
      branchId: 1,
      petId: 1,
      groomerId: 3,
      serviceIds: [2],
      scheduledStart: "2026-06-23T09:00:00-06:00",
      scheduledEnd: "2026-06-23T10:50:00-06:00",
      status: "completed" as const,
      source: "whatsapp" as const,
      notes: "",
      createdById: 3
    },
    {
      id: 2,
      branchId: 1,
      petId: 1,
      groomerId: 3,
      serviceIds: [2],
      scheduledStart: "2026-06-23T13:00:00-06:00",
      scheduledEnd: "2026-06-23T14:00:00-06:00",
      status: "scheduled" as const,
      source: "whatsapp" as const,
      notes: "",
      createdById: 3
    }
  ],
  groomingRecords: [
    {
      id: 1,
      appointmentId: 1,
      actualStart: "2026-06-23T09:00:00-06:00",
      actualEnd: "2026-06-23T10:50:00-06:00",
      groomerNotes: "",
      outcome: "",
      satisfactionNotes: "",
      intakePhotoUrls: [],
      completionPhotoUrls: [],
      intakePhotoPaths: [],
      completionPhotoPaths: []
    }
  ],
  reminderLogs: []
};

describe("grooming business rules", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows only supported appointment lifecycle transitions", () => {
    expect(canTransitionStatus("scheduled", "confirmed")).toBe(true);
    expect(canTransitionStatus("confirmed", "checked_in")).toBe(true);
    expect(canTransitionStatus("checked_in", "in_progress")).toBe(true);
    expect(canTransitionStatus("in_progress", "completed")).toBe(true);
    expect(canTransitionStatus("completed", "scheduled")).toBe(false);
    expect(canTransitionStatus("scheduled", "completed")).toBe(false);
  });

  it("detects groomer double-booking for active appointments", () => {
    const conflict = hasGroomerConflict(appData.appointments, {
      groomerId: 3,
      scheduledStart: "2026-06-23T13:30:00-06:00",
      scheduledEnd: "2026-06-23T14:00:00-06:00"
    });

    expect(conflict).toBe(true);
  });

  it("ignores completed appointments when checking conflicts", () => {
    const conflict = hasGroomerConflict(appData.appointments, {
      groomerId: 3,
      scheduledStart: "2026-06-23T09:30:00-06:00",
      scheduledEnd: "2026-06-23T10:00:00-06:00"
    });

    expect(conflict).toBe(false);
  });

  it("generates a Spanish WhatsApp-ready reminder", () => {
    const message = buildReminderMessage({
      customerName: "Roberto",
      petName: "Max",
      branchName: "Sucursal Zona 10",
      appointmentStart: "2026-06-23T13:00:00-06:00",
      serviceNames: ["Baño medicado", "Corte de uñas"]
    });

    expect(message).toContain("Hola Roberto");
    expect(message).toContain("Max");
    expect(message).toContain("CONFIRMAR");
    expect(message).toContain("REPROGRAMAR");
  });

  it("rounds payment amounts to cents before comparing the total", async () => {
    mocks.getRecord.mockResolvedValue({ data: { monto_final: "10.01" }, error: null });
    mocks.replacePayments.mockResolvedValue({ data: {}, error: null });
    const form = new FormData();
    form.set("registro_servicio_id", "42");
    form.set("pago_1", "10.005");

    await expect(savePayments(form)).resolves.toEqual({ ok: true });
    expect(mocks.replacePayments).toHaveBeenCalledWith({
      p_registro_servicio_id: 42,
      p_pagos: [{ metodo_pago_id: 1, monto: "10.005" }],
      p_motivo: null
    });
  });

  it("requires an intake signature before saving a service sheet", async () => {
    const form = new FormData();
    form.set("cita_id", "42");
    form.set("servicio_id", "2");
    form.set("peluquero_id", "3");
    form.set("tamano_id", "1");
    form.set("firma_ingreso_url", "  ");

    await expect(saveHoja(form)).resolves.toEqual({ error: "Completa servicio, groomer, tamaño y firma de ingreso." });
    expect(mocks.startRecord).not.toHaveBeenCalled();
  });

  it("summarizes completed work by groomer and branch", () => {
    expect(getCompletedByGroomer(appData)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          groomer: expect.objectContaining({ id: 3 }),
          completed: 1,
          averageDuration: 110
        })
      ])
    );

    expect(getCompletedByBranch(appData)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          branch: expect.objectContaining({ id: 1 }),
          completed: 1
        })
      ])
    );
  });
});
