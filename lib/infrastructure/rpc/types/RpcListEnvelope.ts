export type RpcListEnvelope<T> = {
  datos: T[];
  total: number;
  limite: number | null;
  offset: number;
};
