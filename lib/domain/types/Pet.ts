import type { PetSize } from "./PetSize";
import type { Species } from "./Species";

export type Pet = {
  id: number;
  customerId: number;
  name: string;
  species: Species;
  breed: string;
  size: PetSize;
  profilePhotoUrl?: string;
  birthdate?: string;
  ageEstimate?: string;
  healthNotes: string;
  behaviorNotes: string;
};
