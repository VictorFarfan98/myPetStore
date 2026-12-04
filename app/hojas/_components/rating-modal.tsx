"use client";

import { useState } from "react";
import { LoaderCircle, Star } from "lucide-react";
import { saveCalificacionGroomer } from "../rating-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function RatingModal({ recordId, groomerName, onClose }: { recordId: number; groomerName: string; onClose: () => void }) {
  const [step, setStep] = useState<"ask" | "rate">("ask");
  const [rating, setRating] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === null) return setMessage("Selecciona una calificación.");
    setPending(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const result = await saveCalificacionGroomer(form);
    setPending(false);
    if (result.error) return setMessage(result.error);
    onClose();
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="rating-title">
    <Card className="w-full max-w-md p-6 shadow-xl">
      {step === "ask" ? <><h2 id="rating-title" className="text-xl font-semibold text-ink">¿Deseas dejar una reseña?</h2><p className="mt-2 text-sm text-slate-600">Tu opinión ayuda a mejorar el servicio de grooming.</p><div className="mt-6 flex justify-end gap-2"><Button onClick={onClose} size="sm" type="button" variant="outline">No, gracias</Button><Button className="bg-jade text-white hover:bg-jade/90" onClick={() => setStep("rate")} size="sm" type="button">Sí, calificar</Button></div></> : <form onSubmit={submit}><input name="registro_servicio_id" type="hidden" value={recordId} readOnly /><h2 id="rating-title" className="text-xl font-semibold text-ink">Calificar a {groomerName}</h2><div className="mt-5 flex items-center justify-center gap-1" aria-label="Calificación de 1 a 5 estrellas">{[1, 2, 3, 4, 5].map((value) => <Button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} estrella${value === 1 ? "" : "s"}`} className="h-10 w-10 p-1" size="icon" variant="ghost"><Star className={`h-9 w-9 ${rating !== null && value <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} /></Button>)}</div><input name="calificacion" type="hidden" value={rating ?? ""} readOnly /><Label className="mt-5 grid gap-1">Comentario (opcional)<Textarea name="calificacion_notas" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} /></Label>{message && <p className="mt-3 text-sm text-rose-700" role="alert">{message}</p>}<div className="mt-6 flex justify-end gap-2"><Button disabled={pending} onClick={() => setStep("ask")} size="sm" type="button" variant="outline">Atrás</Button><Button className="gap-2 bg-jade text-white hover:bg-jade/90" disabled={pending} type="submit">{pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{pending ? "Guardando..." : "Guardar calificación"}</Button></div></form>}
    </Card>
  </div>;
}
