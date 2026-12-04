import { Label } from "@/components/ui/label";

export function ServicePhotoInput({ moment }: { moment: "ingreso" | "egreso" }) {
  const name = `fotos_${moment}`;
  return (
    <div className="grid min-w-0 gap-1">
      <Label htmlFor={name} className="text-sm text-slate-700">Agregar fotos de {moment}</Label>
      <input
        id={name}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        multiple
        aria-describedby={`${name}-formats`}
        className="focus-ring min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2"
      />
      <p id={`${name}-formats`} className="text-sm text-slate-600">JPG, PNG o WebP. Máximo 10 MB por foto.</p>
    </div>
  );
}
