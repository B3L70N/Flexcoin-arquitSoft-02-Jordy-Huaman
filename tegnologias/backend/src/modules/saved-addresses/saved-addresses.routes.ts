import { Router } from "express";
import { authenticate } from "../../shared/authenticate.js";
import { parseBody } from "../../shared/validation.js";
import {
  savedAddressCreateSchema,
  savedAddressIdSchema,
  savedAddressListQuerySchema,
} from "./saved-addresses.schemas.js";
import {
  createSavedAddress,
  deleteSavedAddress,
  listSavedAddresses,
} from "./saved-addresses.service.js";

export const savedAddressesRouter = Router();

savedAddressesRouter.use(authenticate);

savedAddressesRouter.get("/", async (request, response) => {
  const query = parseBody(savedAddressListQuerySchema, request.query);
  const addresses = await listSavedAddresses(request.userId!, query.chainId);
  response.status(200).json({ addresses });
});

savedAddressesRouter.post("/", async (request, response) => {
  const input = parseBody(savedAddressCreateSchema, request.body);
  const address = await createSavedAddress(request.userId!, input);
  response.status(201).json({ address });
});

savedAddressesRouter.delete("/:id", async (request, response) => {
  const { id } = parseBody(savedAddressIdSchema, request.params);
  await deleteSavedAddress(request.userId!, id);
  response.status(204).end();
});
