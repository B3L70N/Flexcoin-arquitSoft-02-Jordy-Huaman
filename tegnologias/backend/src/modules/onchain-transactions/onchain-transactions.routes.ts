import { Router } from "express";
import { authenticate } from "../../shared/authenticate.js";
import { parseBody } from "../../shared/validation.js";
import {
  onchainTransactionCreateSchema,
  onchainTransactionListQuerySchema,
} from "./onchain-transactions.schemas.js";
import {
  listOnchainTransactions,
  registerOnchainTransaction,
} from "./onchain-transactions.service.js";

export const onchainTransactionsRouter = Router();

onchainTransactionsRouter.use(authenticate);

onchainTransactionsRouter.get("/", async (request, response) => {
  const query = parseBody(onchainTransactionListQuerySchema, request.query);
  const transactions = await listOnchainTransactions(request.userId!, query);
  response.status(200).json({ transactions });
});

onchainTransactionsRouter.post("/", async (request, response) => {
  const input = parseBody(onchainTransactionCreateSchema, request.body);
  const result = await registerOnchainTransaction(request.userId!, input);
  response.status(result.created ? 201 : 200).json({ transaction: result.transaction });
});
