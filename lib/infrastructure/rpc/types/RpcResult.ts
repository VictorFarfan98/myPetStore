import type { RpcError } from "./RpcError";

export type RpcResult<T> = {
  data: T | null;
  error: RpcError | null;
};
