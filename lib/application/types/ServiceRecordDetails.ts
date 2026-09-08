export type ServiceRecordDetails = {
  serviceId: number;
  groomerId: number;
  sizeId: number;
  couponId: string | null;
  discount: string;
  intakeSignature: string;
  completionSignature: string | null;
  notes: string | null;
  intakeNotes: string | null;
  conditions: {
    visibleWounds: boolean;
    scratches: boolean;
    irritatedSkin: boolean;
    scabs: boolean;
    inflammation: boolean;
    limping: boolean;
    painOnTouch: boolean;
    fleas: boolean;
    ticks: boolean;
    lice: boolean;
  };
};
