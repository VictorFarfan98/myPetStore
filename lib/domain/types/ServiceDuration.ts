import type { PetSize } from "./PetSize";
import type { Species } from "./Species";

export type ServiceDuration = { serviceId: number; species: Species; size: PetSize; minutes: number; price: string; promotionalPrice?: string };
