import type { Customer } from "./Customer";
import type { Pet } from "./Pet";
import type { PetSizeOption } from "./PetSizeOption";

export type MascotasPageData = {
  pets: Pet[];
  customers: Customer[];
  sizes: PetSizeOption[];
  total: number;
  pageSize: number;
};
