import type { EmailResult } from "./EmailResult";
import type { ServiceCompletedEmail } from "./ServiceCompletedEmail";

export interface EmailProvider {
  sendServiceCompleted(input: ServiceCompletedEmail): Promise<EmailResult>;
}
