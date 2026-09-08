import type { ServiceRecordGateway, ServiceRecordInput } from "@/lib/application/types";

export async function saveServiceRecord(input: ServiceRecordInput, gateway: ServiceRecordGateway) {
  if (input.recordId && input.additionalServicesConfigured) {
    await gateway.replaceAdditionalServices(input.recordId, input.additionalServices);
  }
  if (input.recordId) await gateway.applyPromotion(input.recordId, input.usePromotion);

  const saved = input.recordId
    ? await gateway.update({ ...input, recordId: input.recordId })
    : await gateway.start({ ...input, appointmentId: input.appointmentId as number });
  const recordId = saved.id ?? input.recordId;
  if (!recordId) throw new Error("No se pudo identificar la hoja de servicio.");

  if (!input.recordId) {
    await gateway.applyPromotion(recordId, input.usePromotion);
    await gateway.replaceAdditionalServices(recordId, input.additionalServices);
  }
  await gateway.addPhotos(recordId, input.intakePhotoPaths, input.completionPhotoPaths);

  if (input.completionSignature && Number(saved.finalAmount) === 0) {
    try {
      await gateway.registerZeroPayment(recordId);
    } catch {
      throw new Error("No se pudo completar automáticamente la hoja de servicio.");
    }
  }
  if (input.completionSignature) await gateway.sendCompletedEmail(recordId);

  return { completed: Boolean(input.completionSignature), recordId, groomerId: input.groomerId };
}
