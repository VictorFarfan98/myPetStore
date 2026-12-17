import type { Payment, PaymentGateway } from "./types";

function cents(value: string | number) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : null;
}

export async function replacePayments(recordId: number, payments: Payment[], gateway: PaymentGateway) {
  const totalAmount = await gateway.getServiceRecordTotal(recordId);
  if (totalAmount === null || String(totalAmount).trim() === "" || cents(totalAmount) === null) {
    throw new Error("No se pudo validar el total de la hoja de servicio.");
  }
  const total = cents(totalAmount)!;
  const entered = payments.reduce((sum, payment) => sum + cents(payment.amount)!, 0);
  if (entered !== total) throw Object.assign(new Error("La suma de los pagos debe coincidir con el total a pagar."), { code: "PE001" });
  await gateway.replace(recordId, payments.filter((payment) => Number(payment.amount) > 0));
}
