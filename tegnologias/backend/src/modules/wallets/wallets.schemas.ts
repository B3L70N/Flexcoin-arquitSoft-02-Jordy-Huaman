import { z } from "zod";

const addressSchema = z.string().regex(/^0x[a-fA-F0-9]{40}$/);

export const walletNonceSchema = z.object({
  address: addressSchema,
  chainId: z.number().int().positive(),
}).strict();

export const walletVerifySchema = z.object({
  challengeId: z.string().uuid(),
  signature: z.string().regex(/^0x[a-fA-F0-9]{130}$/),
}).strict();
