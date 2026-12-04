import type { Role } from "./Role";

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
  branchIds: number[];
  active: boolean;
  calendarColor?: string;
};
