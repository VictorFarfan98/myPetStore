"use client";

export function PhotoPreviews({ label, urls, loading = false }: { label: string; urls: string[]; loading?: boolean }) {
  if (loading) return <p className="text-sm text-slate-500" role="status">Cargando fotos…</p>;
  if (urls.length === 0) return null;
  return <section aria-label={label}><p className="mb-2 text-sm font-semibold text-ink">{label}</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{urls.map((src, index) => <figure key={src} className="space-y-1">
    {/* eslint-disable-next-line @next/next/no-img-element -- signed private-storage URLs are displayed directly. */}
    <img src={src} alt={`${label} ${index + 1}`} className="aspect-[4/3] w-full rounded-lg border border-slate-200 bg-slate-100 object-contain" />
    <figcaption className="text-xs text-slate-500">Foto {index + 1}</figcaption>
  </figure>)}</div></section>;
}
