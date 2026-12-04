"use client";

import { useState } from "react";
import type { MascotasPageData, Pet } from "@/lib/domain/types";
import { MascotaForm } from "./mascota-form";
import { MascotasDirectory } from "./mascotas-directory";

export function MascotasBrowser({ data, page, initialQuery }: { data: MascotasPageData; page: number; initialQuery: string }) {
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [editVersion, setEditVersion] = useState(0);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  return <>
    <MascotaForm key={`${editingPet?.id ?? "new"}-${editVersion}`} data={data} editingPet={editingPet} message={message} onMessage={setMessage} onCancelEdit={() => setEditingPet(null)} />
    <MascotasDirectory data={data} page={page} initialQuery={initialQuery} onEdit={(pet) => { setEditingPet(pet); setEditVersion((version) => version + 1); setMessage(null); }} onMessage={setMessage} />
  </>;
}
