import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appointmentGateway: { create: vi.fn(), update: vi.fn(), remove: vi.fn(), cancel: vi.fn() },
  serviceRecordGateway: {
    start: vi.fn(), update: vi.fn(), replaceAdditionalServices: vi.fn(), applyPromotion: vi.fn(),
    addPhotos: vi.fn(), registerZeroPayment: vi.fn(), sendCompletedEmail: vi.fn(), remove: vi.fn()
  },
  couponGateway: { listByClient: vi.fn(), getName: vi.fn() },
  paymentGateway: { getServiceRecordTotal: vi.fn(), replace: vi.fn() },
  paquetesCrear: vi.fn(),
  paquetesAsignar: vi.fn(),
  revalidatePath: vi.fn()
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/infrastructure/appointments", () => ({ appointmentGateway: mocks.appointmentGateway }));
vi.mock("@/lib/infrastructure/service-records", () => ({ serviceRecordGateway: mocks.serviceRecordGateway }));
vi.mock("@/lib/infrastructure/coupons", () => ({ couponGateway: mocks.couponGateway }));
vi.mock("@/lib/infrastructure/payments", () => ({ paymentGateway: mocks.paymentGateway }));
vi.mock("@/lib/rpc/paquetes", () => ({ paquetesCrear: mocks.paquetesCrear, paquetesAsignar: mocks.paquetesAsignar }));

import { createCita } from "./agenda/actions";
import { applyCoupon, savePayments } from "./hojas/actions";
import { saveHoja } from "./hojas/service-record-actions";
import { assignPaquete, createPaquete } from "./paquetes/actions";

const rpcError = (code: string) => Object.assign(new Error("error de prueba"), { code });

function form(entries: Record<string, string>) {
  const data = new FormData();
  Object.entries(entries).forEach(([name, value]) => data.set(name, value));
  return data;
}

function citaForm() {
  return form({
    sucursal_id: "4",
    mascota_id: "8",
    peluquero_id: "3",
    servicio_id: "2",
    fecha: "2026-09-10",
    hora: "09:30",
    origen: "whatsapp"
  });
}

function hojaForm() {
  const data = form({
    cita_id: "10",
    servicio_id: "2",
    peluquero_id: "3",
    tamano_id: "1",
    firma_ingreso_url: "firma-ingreso",
    firma_entrega_url: "firma-entrega",
    observaciones_ingreso: "Llega tranquilo",
    notas_servicio: "Usar shampoo suave",
    cupon_id: "coupon-1",
    descuento_cupon: "10.00",
    adicionales_configurados: "true",
    usar_promocion: "on",
    heridas_visibles: "on"
  });
  data.append("adicional_id", "7");
  data.append("foto_ingreso_path", "services/10/ingreso/in.jpg");
  data.append("foto_egreso_path", "services/10/egreso/out.jpg");
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.appointmentGateway.create.mockResolvedValue(undefined);
  mocks.serviceRecordGateway.start.mockResolvedValue({ id: 42, finalAmount: "0.00" });
  mocks.serviceRecordGateway.update.mockResolvedValue({ id: 42, finalAmount: "25.00" });
  mocks.serviceRecordGateway.replaceAdditionalServices.mockResolvedValue(undefined);
  mocks.serviceRecordGateway.applyPromotion.mockResolvedValue(undefined);
  mocks.serviceRecordGateway.addPhotos.mockResolvedValue(undefined);
  mocks.serviceRecordGateway.registerZeroPayment.mockResolvedValue(undefined);
  mocks.serviceRecordGateway.sendCompletedEmail.mockResolvedValue(undefined);
  mocks.paymentGateway.getServiceRecordTotal.mockResolvedValue("50.00");
  mocks.paymentGateway.replace.mockResolvedValue(undefined);
  mocks.couponGateway.listByClient.mockResolvedValue([]);
  mocks.paquetesCrear.mockResolvedValue({ data: {}, error: null });
  mocks.paquetesAsignar.mockResolvedValue({ data: { cupones_generados: 2 }, error: null });
});

describe("acciones de alto riesgo", () => {
  it("rechaza una cita incompleta sin llamar al gateway", async () => {
    const result = await createCita(form({ fecha: "2026-09-10", hora: "09:30" }));

    expect(result).toEqual({ error: "Completa sucursal, mascota, groomer y servicio." });
    expect(mocks.appointmentGateway.create).not.toHaveBeenCalled();
  });

  it("mapea y revalida una cita válida", async () => {
    await expect(createCita(citaForm())).resolves.toEqual({ ok: true });

    expect(mocks.appointmentGateway.create).toHaveBeenCalledWith({
      branchId: 4,
      petId: 8,
      groomerId: 3,
      serviceId: 2,
      start: "2026-09-10T09:30:00-06:00",
      source: "whatsapp"
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/agenda");
  });

  it.each([
    ["PV001", "Los datos de la cita no son válidos."],
    ["PN001", "No existe la configuración de precio y duración para este servicio."]
  ])("traduce SQLSTATE %s al guardar una cita", async (code, error) => {
    mocks.appointmentGateway.create.mockRejectedValueOnce(rpcError(code));

    await expect(createCita(citaForm())).resolves.toEqual({ error });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("rechaza una hoja sin firma ni infraestructura", async () => {
    const data = hojaForm();
    data.set("firma_ingreso_url", " ");

    await expect(saveHoja(data)).resolves.toEqual({ error: "Completa servicio, groomer, tamaño y firma de ingreso." });
    expect(mocks.serviceRecordGateway.start).not.toHaveBeenCalled();
  });

  it("mapea una hoja completada, usa el proveedor externo y revalida ambas rutas", async () => {
    const data = hojaForm();
    data.append("adicional_id", "7");
    await expect(saveHoja(data)).resolves.toEqual({ ok: true, completed: true, recordId: 42, groomerId: 3 });

    expect(mocks.serviceRecordGateway.start).toHaveBeenCalledWith(expect.objectContaining({
      appointmentId: 10,
      serviceId: 2,
      groomerId: 3,
      sizeId: 1,
      couponId: "coupon-1",
      discount: "10.00",
      intakeSignature: "firma-ingreso",
      completionSignature: "firma-entrega",
      additionalServices: [{ serviceId: 7, quantity: 1 }],
      usePromotion: true,
      conditions: expect.objectContaining({ visibleWounds: true, fleas: false })
    }));
    expect(mocks.serviceRecordGateway.applyPromotion).toHaveBeenCalledWith(42, true);
    expect(mocks.serviceRecordGateway.replaceAdditionalServices).toHaveBeenCalledWith(42, [{ serviceId: 7, quantity: 1 }]);
    expect(mocks.serviceRecordGateway.addPhotos).toHaveBeenCalledWith(42, ["services/10/ingreso/in.jpg"], ["services/10/egreso/out.jpg"]);
    expect(mocks.serviceRecordGateway.registerZeroPayment).toHaveBeenCalledWith(42);
    expect(mocks.serviceRecordGateway.sendCompletedEmail).toHaveBeenCalledWith(42);
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(1, "/hojas");
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(2, "/agenda");
  });

  it("traduce el permiso SQLSTATE de una hoja", async () => {
    mocks.serviceRecordGateway.start.mockRejectedValueOnce(rpcError("PA001"));

    await expect(saveHoja(hojaForm())).resolves.toEqual({ error: "No tienes permiso para editar esta hoja." });
    expect(mocks.serviceRecordGateway.sendCompletedEmail).not.toHaveBeenCalled();
  });

  it("rechaza pagos cuya suma no coincide sin reemplazarlos", async () => {
    const data = form({ registro_servicio_id: "42", pago_1: "20.00", pago_2: "20.00" });

    await expect(savePayments(data)).resolves.toEqual({ error: "La suma de los pagos debe coincidir con el total a pagar." });
    expect(mocks.paymentGateway.getServiceRecordTotal).toHaveBeenCalledWith(42);
    expect(mocks.paymentGateway.replace).not.toHaveBeenCalled();
  });

  it("mapea pagos válidos en centavos y revalida hojas", async () => {
    const data = form({ registro_servicio_id: "42", pago_1: "30.00", pago_2: "20.00", pago_3: "0" });

    await expect(savePayments(data)).resolves.toEqual({ ok: true });
    expect(mocks.paymentGateway.replace).toHaveBeenCalledWith(42, [
      { methodId: 1, amount: "30.00" },
      { methodId: 2, amount: "20.00" }
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/hojas");
  });

  it("no consulta infraestructura para montos de pago inválidos", async () => {
    const data = form({ registro_servicio_id: "42", pago_1: "-1" });

    await expect(savePayments(data)).resolves.toEqual({ error: "Revisa los montos de pago." });
    expect(mocks.paymentGateway.getServiceRecordTotal).not.toHaveBeenCalled();
    expect(mocks.paymentGateway.replace).not.toHaveBeenCalled();
  });

  it("calcula un cupón válido y limita el descuento al monto base", async () => {
    mocks.couponGateway.listByClient.mockResolvedValueOnce([{
      id: "coupon-1", name: "Promoción", serviceId: 2, type: "porcentaje", value: "150",
      expirationDate: null, redeemedAt: null, active: true, singleUse: true
    }]);

    await expect(applyCoupon(form({ cliente_id: "5", servicio_id: "2", monto_base: "80", cupon_id: "coupon-1" }))).resolves.toEqual({ couponId: "coupon-1", discount: "80.00" });
    expect(mocks.couponGateway.listByClient).toHaveBeenCalledWith(5);
  });

  it("rechaza un cupón expirado o de otro servicio", async () => {
    mocks.couponGateway.listByClient.mockResolvedValueOnce([{
      id: "coupon-1", name: "Vencido", serviceId: 99, type: "monto_fijo", value: "20",
      expirationDate: "2020-01-01", redeemedAt: null, active: true, singleUse: false
    }]);

    await expect(applyCoupon(form({ cliente_id: "5", servicio_id: "2", monto_base: "80" }))).resolves.toEqual({ error: "El cliente no tiene un cupón válido para este servicio." });
  });

  it("rechaza paquetes inconsistentes antes del RPC y mapea precio válido", async () => {
    const invalid = form({ nombre: "Baño", precio: "0", vigencia_dias: "30", servicios: "[]" });
    await expect(createPaquete(invalid)).resolves.toEqual({ error: "Ingresa un nombre, precio y vigencia válidos para el paquete." });
    expect(mocks.paquetesCrear).not.toHaveBeenCalled();

    const valid = form({ nombre: "Baño", precio: "125.5", vigencia_dias: "30", servicios: JSON.stringify([{ servicio_id: 2, cantidad: 2 }]) });
    await expect(createPaquete(valid)).resolves.toEqual({ ok: true });
    expect(mocks.paquetesCrear).toHaveBeenCalledWith({
      p_nombre: "Baño", p_precio: "125.50", p_vigencia_dias: 30, p_servicios: [{ servicio_id: 2, cantidad: 2 }]
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/paquetes");
  });

  it("traduce SQLSTATE y revalida las rutas de una asignación de paquete", async () => {
    await expect(assignPaquete(form({ paquete_id: "4", cliente_id: "5" }))).resolves.toEqual({ ok: true, coupons: 2 });
    expect(mocks.paquetesAsignar).toHaveBeenCalledWith(4, 5);
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(1, "/paquetes");
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(2, "/cupones");
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(3, "/hojas");

    mocks.paquetesAsignar.mockResolvedValueOnce({ data: null, error: { code: "PN001" } });
    await expect(assignPaquete(form({ paquete_id: "4", cliente_id: "5" }))).resolves.toEqual({ error: "El paquete o cliente seleccionado no existe o está inactivo." });
  });
});
