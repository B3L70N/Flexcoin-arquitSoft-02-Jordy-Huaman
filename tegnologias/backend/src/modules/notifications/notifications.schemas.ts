import { z } from "zod";

export const notificationListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  unreadOnly: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
}).strict();

export const notificationIdSchema = z.object({ id: z.string().uuid() }).strict();
