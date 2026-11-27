import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event): Promise<Notice[]> => {
  const user = await requireActiveUser(event)
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT n.id, n.text, n.color, n.created_at, u.id AS user_id, u.name
       FROM notices n JOIN users u ON u.id = n.user_id
      WHERE n.company_id = ?
      ORDER BY n.id DESC LIMIT 60`,
    [user.companyId],
  )
  return rows.map(r => ({ id: r.id, userId: r.user_id, name: r.name, text: r.text, color: r.color, at: new Date(r.created_at).getTime() }))
})
