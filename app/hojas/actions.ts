"use server";

import { revalidatePath } from "next/cache";
import { applyCoupon as applyCouponUseCase, couponName, listAvailableCoupons } from "@/lib/application/coupons";
import { replacePayments } from "@/lib/application/payments";
import { couponGateway } from "@/lib/infrastructure/coupons";
import { paymentGateway } from "@/lib/infrastructure/payments";

function code(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined;
}

export async function getCouponName(couponId: string) {
  const id = couponId.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return { name: "Cupón aplicado" };
  try {
    return { name: (await couponName(id, couponGateway)) ?? "Cupón aplicado" };
  } catch {
    return { name: "Cupón aplicado" };
  }
}

export async function applyCoupon(formData: FormData) {
  const clientId = Number(formData.get("cliente_id"));
  const serviceId = Number(formData.get("servicio_id"));
  const baseAmount = Number(formData.get("monto_base"));
  if (!Number.isInteger(clientId) || !Number.isInteger(serviceId) || !Number.isFinite(baseAmount) || baseAmount < 0) return { error: "No se pudo calcular el cupón." };
  try {
    return await applyCouponUseCase({ clientId, serviceId, baseAmount, couponId: String(formData.get("cupon_id") ?? "").trim() || undefined }, couponGateway);
  } catch (error) {
    return { error: code(error) ? "No se pudieron consultar los cupones del cliente." : "El cliente no tiene un cupón válido para este servicio." };
  }
}

export async function listClientCoupons(formData: FormData) {
  const clientId = Number(formData.get("cliente_id"));
  const serviceId = Number(formData.get("servicio_id"));
  if (!Number.isInteger(clientId) || !Number.isInteger(serviceId)) return { error: "No se pudieron consultar los cupones." };
  try {
    return { coupons: await listAvailableCoupons(clientId, serviceId, couponGateway) };
  } catch {
    return { error: "No se pudieron consultar los cupones del cliente." };
  }
}

export async function savePayments(formData: FormData) {
  const recordId = Number(formData.get("registro_servicio_id"));
  if (!Number.isInteger(recordId) || recordId <= 0) return { error: "La hoja seleccionada no es válida." };

  const payments = [...formData.entries()]
    .filter(([name]) => name.startsWith("pago_"))
    .map(([name, value]) => ({ methodId: Number(name.slice(5)), amount: String(value).trim() }))
    .filter((payment) => payment.amount !== "");
  if (payments.some((payment) => !Number.isInteger(payment.methodId) || !Number.isFinite(Number(payment.amount)) || Number(payment.amount) < 0)) return { error: "Revisa los montos de pago." };

  try {
    await replacePayments(recordId, payments, paymentGateway);
    revalidatePath("/hojas");
    return { ok: true };
  } catch (error) {
    console.error("Failed to save service payments", {
      recordId,
      code: code(error),
      message: error instanceof Error ? error.message : String(error)
    });
    if (code(error) === "PA001") return { error: "No tienes permiso para modificar los pagos." };
    if (code(error) === "PN001") return { error: "La hoja de servicio no existe." };
    if (code(error) === "PE001" || (error instanceof Error && error.message === "PAGOS_EXCEDEN_MONTO_FINAL")) {
      return { error: "El pago no coincide con el total actualizado. Revisa los montos de la hoja.", refresh: true };
    }
    return { error: "No se pudieron guardar los pagos." };
  }
}
