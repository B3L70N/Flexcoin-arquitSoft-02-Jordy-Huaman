import { z } from "zod";

export const onchainTransactionCreateSchema = z.object({
  chainId: z.number().int(),
  txHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  direction: z.enum(["send", "receive"]),
  tokenContract: z.string().min(1).max(64),
  fromAddress: z.string().min(1).max(64),
  toAddress: z.string().min(1).max(64),
  amountBaseUnits: z.string().regex(/^[1-9]\d*$/),
  decimals: z.number().int().min(0).max(36),
  status: z.enum(["pending", "confirmed", "failed"]).default("pending"),
}).strict();

export const onchainTransactionListQuerySchema = z.object({
  chainId: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
}).strict();
