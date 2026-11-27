import type { RowDataPacket } from '~~/server/utils/db'

/** History of the company-wide "Todos" (All) chat, the person's guild chat and their private messages. */
export default defineEventHandler(async (event): Promise<ChatMessage[]> => {
  const user = await requireActiveUser(event)
  const db = await useDb()
  const [[gm]] = await db.query<RowDataPacket[]>('SELECT guild_id FROM guild_members WHERE user_id = ?', [user.id]) as any
  const guildId = gm?.guild_id ?? 0
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT * FROM (
       SELECT m.id, m.text, m.created_at, m.guild_id, m.to_user_id, u.id AS user_id, u.name, u.color, t.name AS to_name
         FROM messages m JOIN users u ON u.id = m.user_id LEFT JOIN users t ON t.id = m.to_user_id
        WHERE m.company_id = ? AND m.guild_id IS NULL AND m.to_user_id IS NULL ORDER BY m.id DESC LIMIT 100) AS q_global
     UNION ALL
     SELECT * FROM (
       SELECT m.id, m.text, m.created_at, m.guild_id, m.to_user_id, u.id AS user_id, u.name, u.color, t.name AS to_name
         FROM messages m JOIN users u ON u.id = m.user_id LEFT JOIN users t ON t.id = m.to_user_id
        WHERE m.guild_id = ? ORDER BY m.id DESC LIMIT 100) AS q_guild
     UNION ALL
     SELECT * FROM (
       SELECT m.id, m.text, m.created_at, m.guild_id, m.to_user_id, u.id AS user_id, u.name, u.color, t.name AS to_name
         FROM messages m JOIN users u ON u.id = m.user_id LEFT JOIN users t ON t.id = m.to_user_id
        WHERE m.to_user_id = ? OR (m.user_id = ? AND m.to_user_id IS NOT NULL) ORDER BY m.id DESC LIMIT 200) AS q_dm`,
    [user.companyId, guildId, user.id, user.id],
  )
  return rows
    .map(r => ({
      id: `${r.to_user_id ? 'd' : r.guild_id ? 'G' : 'g'}${r.id}`,
      scope: (r.to_user_id ? 'dm' : r.guild_id ? 'guild' : 'global') as ChatScope,
      userId: r.user_id,
      name: r.name,
      color: r.color,
      text: r.text,
      at: new Date(r.created_at).getTime(),
      ...(r.to_user_id ? { to: r.to_user_id as number, toName: r.to_name as string } : {}),
    }))
    .sort((a, b) => a.at - b.at)
})
