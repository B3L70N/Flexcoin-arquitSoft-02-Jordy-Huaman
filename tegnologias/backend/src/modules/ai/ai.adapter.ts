import { config } from "../../config.js";
import type { AiAdapter } from "./ai.ports.js";
import { FakeAiAdapter } from "./fake-ai.adapter.js";
import { GroqAiAdapter } from "./groq-ai.adapter.js";

export const aiAdapter: AiAdapter = config.aiProvider === "groq"
  ? new GroqAiAdapter()
  : new FakeAiAdapter();
