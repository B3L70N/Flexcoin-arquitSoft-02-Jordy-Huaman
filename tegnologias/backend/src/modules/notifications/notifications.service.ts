import { pool } from "../../db/pool.js";
import { HttpError } from "../../shared/http-error.js";

export async function listNotifications(userId: string, options: { limit: number; unreadOnly: boolean }) {
  const [result, unread] = await Promise.all([pool.query(
    `SELECT id, notification_type AS type, title, body, data, created_at AS "createdAt", read_at AS "readAt"
     FROM user_notifications
     WHERE user_id = $1 AND ($2::boolean = false OR read_at IS NULL)
     ORDER BY created_at DESC
     LIMIT $3`,
    [userId, options.unreadOnly, options.limit],
  ), pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM user_notifications WHERE user_id = $1 AND read_at IS NULL",
    [userId],
  )]);
  return { notifications: result.rows, unreadCount: Number(unread.rows[0]?.count ?? 0) };
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  const result = await pool.query(
    `UPDATE user_notifications SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  if (!result.rowCount) throw new HttpError(404, "NOTIFICATION_NOT_FOUND", "Notificación no encontrada");
}
