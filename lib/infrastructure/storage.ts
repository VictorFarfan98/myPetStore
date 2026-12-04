import { createUserSupabaseBrowserClient } from "@/lib/supabase/client";
import type { StorageProvider } from "./storage/types/StorageProvider";

function createSupabaseStorageProvider(): StorageProvider {
  const supabase = createUserSupabaseBrowserClient();
  return {
    async upload(path, file, contentType) {
      const { error } = await supabase.storage.from("petstore").upload(path, file, { contentType, upsert: false });
      if (error) throw new Error("No se pudieron subir las fotos.");
    }
  };
}

export async function uploadServicePhotos(
  files: File[],
  appointmentId: number,
  moment: "ingreso" | "egreso",
  storage: StorageProvider = createSupabaseStorageProvider()
) {
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error("Cada foto debe ser JPG, PNG o WebP de máximo 10 MB.");
  }
  const paths: string[] = [];
  for (const file of files) {
    const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
    const path = `services/${appointmentId}/${moment}/${crypto.randomUUID()}.${extension}`;
    await storage.upload(path, file, file.type);
    paths.push(path);
  }
  return paths;
}
