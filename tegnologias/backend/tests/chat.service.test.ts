import { beforeEach, describe, expect, it, vi } from "vitest";

const { answer } = vi.hoisted(() => ({ answer: vi.fn() }));

vi.mock("../src/modules/ai/ai.adapter.js", () => ({
  aiAdapter: { answer },
}));

import { answerUserMessage } from "../src/modules/ai/chat.service.js";

describe("assistant message privacy and routing", () => {
  beforeEach(() => answer.mockReset());

  it("passes general product questions without keyword matching", async () => {
    answer.mockResolvedValue({ text: "Te puedo orientar para comenzar.", modelVersion: "test" });

    const result = await answerUserMessage("¿Qué debo saber antes de comenzar?");

    expect(answer).toHaveBeenCalledOnce();
    expect(result.respuesta).toBe("Te puedo orientar para comenzar.");
  });

  it("does not send sensitive content to the provider", async () => {
    const result = await answerUserMessage("Mi clave privada es secret123");

    expect(answer).not.toHaveBeenCalled();
    expect(result.respuesta).toContain("No compartas");
  });
});
