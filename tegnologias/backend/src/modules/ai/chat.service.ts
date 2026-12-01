import { randomUUID } from "node:crypto";
import { HttpError } from "../../shared/http-error.js";
import { aiAdapter } from "./ai.adapter.js";

const approvedContext = Object.freeze({
  product: "QuillaCoin es una interfaz no custodial. El usuario conserva y opera su wallet.",
  wallets: "QuillaCoin admite únicamente wallets Web3 inyectadas en el navegador: MetaMask, Bybit Wallet extensión/Web3, Rabby, Trust Wallet, Coinbase Wallet y Brave Wallet. La disponibilidad depende de que la wallet exponga un proveedor EVM inyectado en el navegador.",
  connection: "QuillaCoin no utiliza WalletConnect por QR externo. Para conectar, usa la extensión o wallet Web3 instalada/integrada en el navegador.",
  polygon: "La aplicación admite Polygon Amoy de prueba y Polygon PoS. Se necesita POL en la wallet para cubrir el gas de las transacciones en Polygon PoS. La red y el token deben verificarse antes de operar.",
  p2p: "Los enlaces P2P llevan a plataformas externas. QuillaCoin no intermedia ni garantiza operaciones, ofertas o métodos de pago.",
  help: "El asistente no consulta datos personales ni de cuenta, y nunca firma o ejecuta transacciones.",
});

const allowedTopic = /quillacoin|polygon|wallet|billetera|usdc|saldo|enviar|env[ií]o|recibir|historial|transacci[oó]n|direcci[oó]n|p2p|ayuda|asistente|red|gas|cripto/i;
const sensitiveInput = /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|\bBearer\s+\S+|\beyJ[A-Za-z0-9_-]{20,}\b|0x[a-fA-F0-9]{40,}|seed phrase|frase semilla|clave privada|private key|contrase(?:ñ|n)a/i;

export async function answerUserMessage(message: string) {
  const requestId = randomUUID();
  if (sensitiveInput.test(message)) {
    return { requestId, respuesta: "No compartas correos, contraseñas, tokens, frases semilla ni claves privadas. No envié tu mensaje al proveedor." };
  }
  if (!allowedTopic.test(message)) {
    return { requestId, respuesta: "Puedo ayudar con el uso de QuillaCoin, Polygon y los servicios P2P externos." };
  }
  try {
    const result = await aiAdapter.answer({ question: message, approvedContext });
    if (!result.text.trim()) throw new Error("AI_PROVIDER_INVALID_RESPONSE");
    return { requestId, respuesta: result.text };
  } catch {
    throw new HttpError(503, "ASSISTANT_UNAVAILABLE", "El asistente no está disponible en este momento");
  }
}
