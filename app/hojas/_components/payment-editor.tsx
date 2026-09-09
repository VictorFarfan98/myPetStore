"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { AppData, GroomingRecord } from "@/lib/domain/types";
import { getCouponName, savePayments } from "../actions";

function hasActionError(result: unknown): result is { error: string } {
  return typeof result === "object" && result !== null && "error" in result && typeof result.error === "string";
}

export function PaymentEditor({ data, record, totalAmount, methods, payments, onClose, onRefresh }: { data: AppData; record: GroomingRecord; totalAmount?: string; methods: NonNullable<AppData["paymentMethods"]>; payments: NonNullable<AppData["payments"]>; onClose: () => void; onRefresh: () => void }) {
  const [message, setMessage] = useState("");
  const [couponName, setCouponName] = useState(record.couponId ? "Consultando..." : "Sin cupón");
  const [pending, setPending] = useState(false);
  const existing = new Map(payments.filter((payment) => payment.recordId === record.id).map((payment) => [payment.methodId, payment.amount]));
  const [amounts, setAmounts] = useState<Record<number, string>>(() => Object.fromEntries(existing));
  const entered = Object.values(amounts).reduce((sum, amount) => sum + (Number(amount) || 0), 0);
  const total = Number(totalAmount);
  const chargeTotal = Number.isFinite(total) ? Math.max(0, total) : NaN;
  const remaining = Number.isFinite(chargeTotal) ? chargeTotal - entered : null;
  const canSave = Number.isFinite(chargeTotal) && Math.round(entered * 100) === Math.round(chargeTotal * 100);
  const discount = Math.max(0, Number(record.discountAmount) || 0);
  const totalBeforeCoupon = Number.isFinite(chargeTotal) ? chargeTotal + discount : NaN;
  const serviceItems = record.serviceItems?.length ? record.serviceItems : (() => {
    const primary = data.services.find((item) => item.id === record.serviceId);
    const additional = data.services.filter((item) => item.additional && record.additionalServiceIds?.includes(item.id));
    const additionalTotal = additional.reduce((sum, item) => sum + Number(item.price ?? 0), 0);
    return [{ name: primary?.name ?? "Servicio", price: Math.max(0, totalBeforeCoupon - additionalTotal).toFixed(2), quantity: undefined }, ...additional.map((item) => ({ name: item.name, price: Number(item.price ?? 0).toFixed(2), quantity: undefined }))];
  })();
  const money = (amount: number) => amount.toLocaleString("es-GT", { style: "currency", currency: "GTQ" });

  useEffect(() => {
    if (!record.couponId) return;
    let active = true;
    void getCouponName(record.couponId).then((result) => { if (active) setCouponName(result.name); });
    return () => { active = false; };
  }, [record.couponId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return setMessage("La suma de los pagos debe coincidir con el total a pagar.");
    setPending(true); setMessage("");
    const result = await savePayments(new FormData(event.currentTarget));
    setPending(false);
    if (hasActionError(result)) return setMessage(result.error);
    onClose();
    onRefresh();
  }

  return <form className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={submit}><input name="registro_servicio_id" type="hidden" value={record.id} readOnly /><div className="mb-3"><h3 className="font-semibold text-ink">Pagos del servicio</h3><p className="text-sm text-slate-500">Ingresa el monto recibido por cada método de pago.</p></div><div className="mb-4 grid gap-2 rounded-lg bg-white p-3 text-sm sm:grid-cols-2 lg:grid-cols-5"><p>Total requerido: <strong>{Number.isFinite(chargeTotal) ? money(chargeTotal) : "Pendiente de definir"}</strong></p><p>Total sin cupón: <strong>{Number.isFinite(totalBeforeCoupon) ? money(totalBeforeCoupon) : "Pendiente de definir"}</strong></p><p>Descuento del cupón: <strong>{money(discount)}</strong></p><p>Ingresado: <strong>{money(entered)}</strong></p><p className={remaining !== null && remaining < 0 ? "text-rose-700" : "text-slate-700"}>{remaining === null ? "Saldo: pendiente de definir" : remaining >= 0 ? <span>Saldo restante: <strong>{money(remaining)}</strong></span> : <span>Excedente: <strong>{money(Math.abs(remaining))}</strong></span>}</p></div><div className="mb-4 rounded-lg bg-white p-3 text-sm"><p className="font-semibold text-ink">Servicios solicitados</p><ul className="mt-2 space-y-1 text-slate-600">{serviceItems.map((item) => <li key={item.name} className="flex justify-between gap-3"><span>{item.name}{item.quantity && item.quantity > 1 ? ` × ${item.quantity}` : ""}</span><strong className="shrink-0 text-slate-700">{money(Number(item.price))}</strong></li>)}</ul></div><label className="mb-4 grid gap-1 text-sm font-medium text-slate-700">Cupón aplicado<input type="text" value={couponName} readOnly className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-slate-600" /></label><div className="grid gap-3 sm:grid-cols-2">{methods.filter((method) => method.name.toLowerCase() !== "cupón").map((method) => <label key={method.id} className="grid gap-1 text-sm font-medium text-slate-700">{method.name}<input name={`pago_${method.id}`} type="number" min="0" step="0.01" value={amounts[method.id] ?? ""} onChange={(event) => setAmounts({ ...amounts, [method.id]: event.target.value })} className="focus-ring rounded-lg border border-slate-300 px-3 py-2" placeholder="0.00" /></label>)}</div>{message && <p className="mt-3 text-sm text-rose-700" role="alert">{message}</p>}<div className="mt-4 flex gap-2"><button disabled={pending || !canSave} className="focus-ring inline-flex items-center gap-2 rounded-lg bg-jade px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{pending ? "Guardando..." : "Guardar pagos"}</button><button type="button" disabled={pending} onClick={onClose} className="focus-ring rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cerrar pagos</button></div></form>;
}
