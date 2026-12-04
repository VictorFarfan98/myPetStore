"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function SignaturePad({ name, label, defaultValue, required = false, onValidityChange }: { name: string; label: string; defaultValue?: string; required?: boolean; onValidityChange?: (valid: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !defaultValue) return;
    const image = new Image();
    image.onload = () => canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = defaultValue;
  }, [defaultValue]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    const context = canvasRef.current!.getContext("2d")!;
    context.beginPath(); context.moveTo(x, y); context.lineTo(x, y); context.stroke();
    setValue(canvasRef.current!.toDataURL("image/png"));
    onValidityChange?.(true);
  }

  function draw(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const { x, y } = point(event);
    const context = canvasRef.current!.getContext("2d")!;
    context.lineTo(x, y); context.stroke();
    setValue(canvasRef.current!.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setValue("");
    onValidityChange?.(false);
  }

  return <div className="grid gap-1 text-sm font-medium text-slate-700">
    <Label htmlFor={name}>{label}</Label>
    <canvas id={name} ref={canvasRef} width={800} height={240} onPointerDown={start} onPointerMove={draw} onPointerUp={() => { drawing.current = false; setValue(canvasRef.current?.toDataURL("image/png") ?? ""); }} onPointerCancel={() => { drawing.current = false; }} className="h-32 w-full touch-none rounded-lg border border-slate-300 bg-white" aria-label={label} />
    <input name={name} type="hidden" value={value} required={required} readOnly />
    <Button type="button" onClick={clear} className="h-auto w-fit p-0 text-xs font-semibold text-slate-600" variant="link">Limpiar firma</Button>
  </div>;
}
