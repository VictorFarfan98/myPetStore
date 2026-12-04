"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function SignaturePad({ name, label, defaultValue, required = false, onValidityChange }: { name: string; label: string; defaultValue?: string; required?: boolean; onValidityChange?: (valid: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const stroke = useRef<{ pointerId: number; hasInk: boolean } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !defaultValue) return;
    const image = new Image();
    image.onload = () => canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = defaultValue;
    return () => { image.onload = null; };
  }, [defaultValue]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    if (stroke.current || !event.isPrimary || event.button !== 0) return;
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) return;
    canvas.setPointerCapture(event.pointerId);
    stroke.current = { pointerId: event.pointerId, hasInk: false };
    const { x, y } = point(event);
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(x, y);
  }

  function draw(event: React.PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.pointerId !== event.pointerId) return;
    const { x, y } = point(event);
    const context = event.currentTarget.getContext("2d")!;
    context.lineTo(x, y); context.stroke();
    stroke.current.hasInk = true;
  }

  function finish(event: React.PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.pointerId !== event.pointerId) return;
    const { hasInk } = stroke.current;
    stroke.current = null;
    if (hasInk) {
      setValue(event.currentTarget.toDataURL("image/png"));
      onValidityChange?.(true);
    }
  }

  function clear() {
    const canvas = canvasRef.current!;
    stroke.current = null;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    setValue("");
    onValidityChange?.(false);
  }

  return <div className="grid gap-1 text-sm font-medium text-slate-700">
    <Label htmlFor={name}>{label}</Label>
    <canvas id={name} ref={canvasRef} width={800} height={240} onPointerDown={start} onPointerMove={draw} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} className="h-32 w-full touch-none rounded-lg border border-slate-300 bg-white touch:h-44" aria-label={label} />
    <input name={name} type="hidden" value={value} required={required} readOnly />
    <Button type="button" onClick={clear} className="h-auto w-fit p-0 text-xs font-semibold text-slate-600" variant="link">Limpiar firma</Button>
  </div>;
}
