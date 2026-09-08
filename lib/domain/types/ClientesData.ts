import type { Customer } from "./Customer";
import type { Pet } from "./Pet";

export type ClientesData = {
  customers: Customer[];
  pets: Pick<Pet, "id" | "customerId" | "name" | "breed">[];
  total: number;
  pageSize: number;
};
