import type { PeluqueroInsertParams } from "./PeluqueroInsertParams";

export type PeluqueroUpdateParams = PeluqueroInsertParams & {
  p_id: number;
};
