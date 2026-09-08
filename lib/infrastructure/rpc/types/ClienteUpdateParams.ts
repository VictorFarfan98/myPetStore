import type { ClienteInsertParams } from "./ClienteInsertParams";

export type ClienteUpdateParams = ClienteInsertParams & {
  p_id: number;
};
