import type { RowDataPacket } from '~~/server/utils/db'

/** Notes left on the logged-in user's desk. */
export default defineEventHandler(async (event): Promise<DeskNote[]> => {
  const user = await requireActiveUser(event)
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT n.id, n.text, n.created_at, n.read_at, u.id AS from_id, u.name, u.color
       FROM desk_notes n JOIN users u ON u.id = n.from_user_id
      WHERE n.to_user_id = ?
      ORDER BY n.id DESC LIMIT 100`,
    [user.id],
  )
  return rows.map(r => ({
    id: r.id,
    fromUserId: r.from_id,
    fromName: r.name,
    fromColor: r.color,
    text: r.text,
    at: new Date(r.created_at).getTime(),
    read: !!r.read_at,
  }))
})
