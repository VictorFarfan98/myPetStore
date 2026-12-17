"use server";

import { isMatch } from "date-fns";
import { revalidatePath } from "next/cache";
import { registerFleaTreatment } from "@/lib/rpc/antipulgas";

export async function saveFleaTreatment(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const recordId = Number(formData.get("registro_servicio_id"));
  const petId = Number(formData.get("mascota_id"));
  const kind = String(formData.get("tipo") ?? "");
  const product = String(formData.get("producto") ?? "").trim();
  const nextApplicationDate = String(formData.get("proxima_aplicacion") ?? "");
  const price = String(formData.get("precio") ?? "");

  if (!Number.isSafeInteger(recordId) || recordId < 1 || !Number.isSafeInteger(petId) || petId < 1 ||
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)) {
    return { error: "La hoja o la mascota seleccionada no es válida." };
  }
  if (!["collar", "pastilla", "pipeta"].includes(kind) || !product || product.length > 160) {
    return { error: "Selecciona el tipo e indica la marca o el producto." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextApplicationDate) ||
      !isMatch(nextApplicationDate, "yyyy-MM-dd")) {
    return { error: "Ingresa una fecha válida para la próxima aplicación." };
  }
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(price)) {
    return { error: "Ingresa un precio en quetzales con hasta dos decimales." };
  }

  const { error } = await registerFleaTreatment({ id, recordId, petId, kind, product, nextApplicationDate, price });
  if (error) {
    if (error.code === "PA001") return { error: "No tienes permiso para registrar antipulgas en esta hoja." };
    if (error.message === "ANTIPULGAS_PAGOS_REGISTRADOS") {
      return { error: "La hoja ya tiene pagos registrados o está completada.", refresh: true };
    }
    if (error.message === "ANTIPULGAS_MASCOTA_CAMBIO" || error.message === "ANTIPULGAS_HOJA_NO_DISPONIBLE" || error.code === "PN001") {
      return { error: "La hoja cambió o ya no está disponible.", refresh: true };
    }
    if (error.message === "ANTIPULGAS_TOTAL_INVALIDO") return { error: "El nuevo total de la hoja no es válido." };
    if (error.message === "ANTIPULGAS_FECHA_INVALIDA") return { error: "La próxima aplicación debe ser posterior a la fecha de hoy." };
    if (error.code === "PV001") return { error: "Revisa los datos de la aplicación antipulgas." };

    console.error("Failed to register flea treatment", { recordId, code: error.code });
    return { error: "No se pudo registrar el antipulgas. Intenta de nuevo." };
  }

  revalidatePath("/hojas");
  revalidatePath("/mascotas");
  return { ok: true };
}
