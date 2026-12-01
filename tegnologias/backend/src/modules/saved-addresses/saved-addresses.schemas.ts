import { z } from "zod";

export const savedAddressCreateSchema = z.object({
  label: z.string().trim().min(1).max(60),
  address: z.string().trim().min(1).max(64),
  chainId: z.number().int(),
}).strict();

export const savedAddressListQuerySchema = z.object({
  chainId: z.coerce.number().int().optional(),
}).strict();

export const savedAddressIdSchema = z.object({
  id: z.string().uuid(),
}).strict();
