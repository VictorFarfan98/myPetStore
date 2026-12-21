"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dateInGuatemala, formatCalendarDate } from "@/lib/domain/date-time";
import type { FleaTreatmentHistoryItem } from "@/lib/domain/types/FleaTreatmentHistoryItem";
import { fleaTreatmentLabels } from "@/lib/labels";
import { getPetFleaTreatments } from "../flea-treatment-actions";

export function PetFleaTreatmentHistory({ petId }: { petId: number }) {
  const [entries, setEntries] = useState<FleaTreatmentHistoryItem[]>();
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function loadHistory() {
    const last = entries?.at(-1);
    setPending(true);
    setError("");
    try {
      const result = await getPetFleaTreatments(petId, last && { id: last.id, appliedAt: last.appliedAt });
      if ("error" in result) return setError(result.error);
      const { entries: page, hasMore } = result;
      setEntries((previous) => [...(previous ?? []), ...page]);
      setHasMore(hasMore);
    } catch {
      setError("No se pudo cargar el historial antipulgas.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mt-4 border-0 bg-white p-3 text-sm text-slate-700 shadow-none">
      <h4 className="font-semibold text-ink">Antipulgas</h4>
      {entries?.length === 0 && <p className="mt-2">No hay aplicaciones antipulgas registradas.</p>}
      {!!entries?.length && (
        <ul className="mt-2 divide-y divide-slate-100">
          {entries.map((entry) => (
            <li key={entry.id} className="py-2">
              <p className="font-medium">{fleaTreatmentLabels[entry.kind]} · {entry.product}</p>
              <p>Aplicación {formatCalendarDate(dateInGuatemala(entry.appliedAt))} · Próxima {formatCalendarDate(entry.nextApplicationDate)}</p>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-rose-700" role="alert">{error}</p>}
      {(!entries || hasMore) && (
        <Button className="mt-2" size="sm" type="button" variant="outline" disabled={pending} onClick={() => void loadHistory()}>
          {pending ? "Cargando…" : entries ? "Ver más" : "Ver historial antipulgas"}
        </Button>
      )}
    </Card>
  );
}
