import { describe, expect, it } from "vitest";
import { FakeAiAdapter } from "../src/modules/ai/fake-ai.adapter.js";

describe("FakeAiAdapter", () => {
  it("answers from the product help domain without account access", async () => {
    const adapter = new FakeAiAdapter();
    const result = await adapter.answer({ question: "¿Cómo funciona P2P?", approvedContext: {} });
    expect(result.text).toContain("externas");
    expect(result.modelVersion).toBe("fake-v1");
  });

  it("returns a non-binding risk signal from minimized synthetic features", async () => {
    const adapter = new FakeAiAdapter();
    const result = await adapter.assess({ eventType: "TRANSFER_COMPLETED", amountBucket: "HIGH" });
    expect(result.level).toBe("REVIEW");
    expect(result.reasonCodes).toEqual(["AMOUNT_BUCKET_HIGH"]);
  });

  it("explains the supported injected wallets and POL gas requirement", async () => {
    const adapter = new FakeAiAdapter();
    const result = await adapter.answer({ question: "¿Puedo usar WalletConnect?", approvedContext: {} });
    expect(result.text).toContain("MetaMask");
    expect(result.text).toContain("No utiliza WalletConnect");
    expect(result.text).toContain("POL");
  });
});
