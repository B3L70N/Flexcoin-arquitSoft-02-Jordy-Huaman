import { z } from "zod";

export const chatMessageSchema = z.object({
  mensaje: z.string().trim().min(1).max(2000),
}).strict();
