"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Label } from "@/components/ui/label";
import { isServicePhoto, servicePhotoTypes } from "@/lib/infrastructure/storage";
import { PhotoPreviews } from "@/components/service-photos/photo-previews";

const pickerLabelClass = "inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50";

export function ServicePhotoInput({ moment, disabled, onChange }: {
  moment: "ingreso" | "egreso";
  disabled: boolean;
  onChange: (files: File[]) => void;
}) {
  const id = useId();
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([]);
  const [message, setMessage] = useState("");
  const previewUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;

    const accepted = files.filter(isServicePhoto);
    setMessage(accepted.length === files.length ? "" : "Algunas fotos no se agregaron. Usa archivos JPG, PNG o WebP de hasta 10 MB.");
    const addedPhotos = accepted.map((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.current.add(url);
      return { file, url };
    });
    const nextPhotos = [...photos, ...addedPhotos];
    setPhotos(nextPhotos);
    onChange(nextPhotos.map(({ file }) => file));
  }

  function removePhoto(url: string) {
    const nextPhotos = photos.filter((photo) => photo.url !== url);
    setPhotos(nextPhotos);
    onChange(nextPhotos.map(({ file }) => file));
    previewUrls.current.delete(url);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap gap-2">
        <div>
          <input id={`${id}-files`} type="file" accept={servicePhotoTypes.join(",")} multiple disabled={disabled} onChange={addPhotos} aria-describedby={`${id}-formats`} className="peer sr-only" />
          <Label htmlFor={`${id}-files`} className={pickerLabelClass}>Agregar fotos de {moment}</Label>
        </div>
        <div>
          <input id={`${id}-camera`} type="file" accept={servicePhotoTypes.join(",")} capture="environment" disabled={disabled} onChange={addPhotos} aria-describedby={`${id}-formats`} className="peer sr-only" />
          <Label htmlFor={`${id}-camera`} className={pickerLabelClass}>Tomar foto de {moment}</Label>
        </div>
      </div>
      <p id={`${id}-formats`} className="text-sm text-slate-600">JPG, PNG o WebP. Máximo 10 MB por foto.</p>
      {message && <p className="text-sm text-rose-700" role="alert">{message}</p>}
      <PhotoPreviews
        label="Fotos por guardar"
        urls={photos.map(({ url }) => url)}
        onRemove={removePhoto}
        disabled={disabled}
      />
    </div>
  );
}
