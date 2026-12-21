export type MascotaHistoryItem = {
  id: number;
  recordId: number | null;
  scheduledStart: string;
  status: string;
  branchName: string;
  serviceName: string;
  groomerName: string;
  notes: string;
  outcome: string;
  hasSignature: boolean;
  hasPhotos: boolean;
};
