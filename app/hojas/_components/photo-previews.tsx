"use client";

import { Button } from "@/components/ui/button";

export function PhotoPreviews({ label, urls, loading = false, onRemove, disabled }: {
  label: string;
  urls: string[];
  loading?: boolean;
  onRemove?: (url: string) => void;
  disabled?: boolean;
}) {
  if (loading) return <p className="text-sm text-slate-500" role="status">Cargando fotos…</p>;
  if (urls.length === 0) return null;
  return <section aria-label={label}><p className="mb-2 text-sm font-semibold text-ink">{label}</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{urls.map((src, index) => <figure key={src} className="space-y-1">
    {/* eslint-disable-next-line @next/next/no-img-element -- render signed and local blob URLs directly. */}
    <img src={src} alt={`${label} ${index + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg border border-slate-200 bg-slate-100 object-contain" />
    <figcaption className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <span>Foto {index + 1}</span>
      {onRemove && <Button type="button" variant="outline" size="sm" onClick={() => onRemove(src)} disabled={disabled} aria-label={`Quitar foto ${index + 1}`}>Quitar</Button>}
    </figcaption>
  </figure>)}</div></section>;
}
