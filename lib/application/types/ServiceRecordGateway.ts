import type { SavedServiceRecord } from "./SavedServiceRecord";
import type { ServiceRecordDetails } from "./ServiceRecordDetails";
import type { ServiceRecordInput } from "./ServiceRecordInput";

export type ServiceRecordGateway = {
  start(input: ServiceRecordDetails & { appointmentId: number }): Promise<SavedServiceRecord>;
  update(input: ServiceRecordDetails & { recordId: number }): Promise<SavedServiceRecord>;
  replaceAdditionalServices(recordId: number, services: ServiceRecordInput["additionalServices"]): Promise<void>;
  applyPromotion(recordId: number, usePromotion: boolean): Promise<void>;
  addPhotos(recordId: number, intake: string[], completion: string[]): Promise<void>;
  registerZeroPayment(recordId: number): Promise<void>;
  sendCompletedEmail(recordId: number): Promise<unknown>;
  remove(recordId: number): Promise<void>;
};
