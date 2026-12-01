import type { AiAdapter } from "./ai.ports.js";

export class FakeAiAdapter implements AiAdapter {
  async answer(input: { question: string; approvedContext: Readonly<Record<string, string>> }): Promise<{ text: string; modelVersion: string }> {
    const question = input.question.toLocaleLowerCase("es");
    let text = "Puedo orientarte sobre QuillaCoin, Polygon y los enlaces P2P externos. No puedo firmar ni realizar operaciones.";
    if (question.includes("saldo")) {
      text = "Consulta tu saldo desde Resumen. El saldo se lee de la red y de la wallet conectada.";
    } else if (["metamask", "bybit", "rabby", "trust wallet", "coinbase wallet", "brave wallet", "walletconnect", "wallet connect", "gas", "pol"].some((term) => question.includes(term))) {
      text = "QuillaCoin admite wallets Web3 inyectadas en el navegador: MetaMask, Bybit Wallet extensión/Web3, Rabby, Trust Wallet, Coinbase Wallet y Brave Wallet, si exponen un proveedor EVM inyectado. No utiliza WalletConnect por QR externo. Para pagar el gas en Polygon PoS necesitas POL en esa wallet.";
    } else if (question.includes("p2p")) {
      text = "QuillaCoin enlaza con plataformas P2P externas, pero no procesa pagos ni garantiza ofertas o medios de pago.";
    } else if (question.includes("enviar") || question.includes("transfer")) {
      text = "Puedes preparar el envío en la pestaña Enviar. Revisa red, dirección y monto, y confirma únicamente desde tu wallet.";
    }
    return { text, modelVersion: "fake-v1" };
  }

  async assess(input: Readonly<Record<string, string | number | boolean>>) {
    const amountBucket = input.amountBucket;
    const review = amountBucket === "HIGH";
    return {
      level: review ? "REVIEW" as const : "LOW" as const,
      reasonCodes: review ? ["AMOUNT_BUCKET_HIGH"] : [],
      explanation: review
        ? "Señal informativa por el rango del monto. Requiere revisión humana."
        : "No se generó una señal para revisión con las reglas de prueba.",
      modelVersion: "fake-v1",
    };
  }
}
