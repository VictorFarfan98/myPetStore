export type RpcError = {
  code: string;
  message: string;
  details?: string;
  hint?: string;
  httpStatus: number;
};
