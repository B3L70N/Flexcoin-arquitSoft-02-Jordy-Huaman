import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../../shared/authenticate.js";
import { parseBody } from "../../shared/validation.js";
import { walletNonceSchema, walletVerifySchema } from "./wallets.schemas.js";
import {
  createWalletChallenge,
  listWallets,
  verifyAndLinkWallet,
} from "./wallets.service.js";

export const walletsRouter = Router();

const walletLinkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

walletsRouter.use(authenticate);
walletsRouter.get("/", async (request, response) => {
  const wallets = await listWallets(request.userId!);
  response.status(200).json({ wallets });
});

walletsRouter.post("/nonce", walletLinkLimiter, async (request, response) => {
  const input = parseBody(walletNonceSchema, request.body);
  const challenge = await createWalletChallenge(
    request.userId!,
    input.address,
    input.chainId,
  );
  response.status(201).json(challenge);
});

walletsRouter.post("/verify", walletLinkLimiter, async (request, response) => {
  const input = parseBody(walletVerifySchema, request.body);
  const result = await verifyAndLinkWallet(
    request.userId!,
    input.challengeId,
    input.signature,
  );
  response.status(201).json(result);
});
