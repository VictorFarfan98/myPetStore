import "server-only";

import { registrosServicioFotosListar } from "@/lib/rpc/registros_servicio";
import { createUserSupabaseClient } from "@/lib/supabase/server";

export async function loadServiceRecordPhotos(recordId: number) {
  const result = await registrosServicioFotosListar(recordId);
  if (result.error || !result.data) throw new Error("No se pudieron cargar las fotos.");

  const supabase = await createUserSupabaseClient();
  const photos = await Promise.all(result.data.map(async (photo) => {
    const { data, error } = await supabase.storage.from("petstore").createSignedUrl(photo.ruta_storage, 3600);
    return error ? null : { moment: photo.momento, url: data.signedUrl };
  }));
  return photos.filter((photo): photo is { moment: "ingreso" | "egreso"; url: string } => Boolean(photo));
}
