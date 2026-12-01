import { Router } from "express";
import { authenticate } from "../../shared/authenticate.js";
import { parseBody } from "../../shared/validation.js";
import { notificationIdSchema, notificationListSchema } from "./notifications.schemas.js";
import { listNotifications, markNotificationRead } from "./notifications.service.js";

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get("/", async (request, response) => {
  const query = parseBody(notificationListSchema, request.query);
  const result = await listNotifications(request.userId!, query);
  response.status(200).json(result);
});

notificationsRouter.patch("/:id/read", async (request, response) => {
  const { id } = parseBody(notificationIdSchema, request.params);
  await markNotificationRead(request.userId!, id);
  response.status(204).end();
});
