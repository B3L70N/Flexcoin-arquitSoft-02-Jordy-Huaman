import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../../shared/authenticate.js";
import { parseBody } from "../../shared/validation.js";
import { answerUserMessage } from "./chat.service.js";
import { chatMessageSchema } from "./chat.schemas.js";

export const assistantRouter = Router();
const assistantRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

assistantRouter.post("/mensajes", authenticate, assistantRateLimit, async (request, response) => {
  const { mensaje } = parseBody(chatMessageSchema, request.body);
  const result = await answerUserMessage(mensaje);
  response.status(200).json(result);
});
