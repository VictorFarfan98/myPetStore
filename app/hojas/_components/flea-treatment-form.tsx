"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { addDays, format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayInGuatemala } from "@/lib/domain/date-time";
import { fleaTreatmentLabels } from "@/lib/labels";
import { saveFleaTreatment } from "../flea-treatment-actions";

export function FleaTreatmentForm({ recordId, petId, onClose, onSaved, onInvalidated }: {
  recordId: number;
  petId: number;
  onClose: () => void;
  onSaved: () => void;
  onInvalidated: (error: string) => void;
}) {
  const requestId = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const today = todayInGuatemala();
  const tomorrow = format(addDays(parseISO(today), 1), "yyyy-MM-dd");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    requestId.current ??= crypto.randomUUID();
    formData.set("id", requestId.current);
    formData.set("registro_servicio_id", String(recordId));
    formData.set("mascota_id", String(petId));

    setError("");
    setPending(true);
    try {
      const result = await saveFleaTreatment(formData);
      if (result.refresh && result.error) return onInvalidated(result.error);
      if (result.error) return setError(result.error);
      onSaved();
    } catch {
      setError("No se pudo registrar el antipulgas. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={submit}>
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
        <Label className="grid gap-1">
          Tipo
          <select required name="tipo" defaultValue="" className="focus-ring h-10 rounded-lg border border-slate-300 bg-white px-3">
            <option value="" disabled>Selecciona el tipo</option>
            {Object.entries(fleaTreatmentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Label>
        <Label className="grid gap-1">Marca o producto<Input name="producto" required maxLength={160} /></Label>
        <Label className="grid gap-1">Fecha de aplicación<Input type="date" value={today} readOnly className="bg-slate-100" /></Label>
        <Label className="grid gap-1">Próxima aplicación<Input name="proxima_aplicacion" type="date" min={tomorrow} required /></Label>
        <Label className="grid gap-1">Precio (Q)<Input name="precio" type="number" min="0" max="99999999.99" step="0.01" required /></Label>
      </fieldset>
      {error && <p className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar antipulgas"}</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cerrar antipulgas</Button>
      </div>
    </form>
  );
}
