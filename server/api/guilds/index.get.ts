import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT g.id, g.name, g.tag, g.color, g.owner_id, g.join_policy, o.name AS owner_name, COUNT(gm.user_id) AS members
       FROM guilds g
       LEFT JOIN guild_members gm ON gm.guild_id = g.id
       LEFT JOIN users o ON o.id = g.owner_id
      WHERE g.company_id = ?
      GROUP BY g.id ORDER BY members DESC, g.name`,
    [user.companyId],
  )
  const [[mine]] = await db.query<RowDataPacket[]>('SELECT guild_id FROM guild_members WHERE user_id = ?', [user.id]) as any
  const [invites] = await db.query<RowDataPacket[]>(
    `SELECT g.id, g.name, g.tag, g.color, u.name AS invited_by
       FROM guild_invites i JOIN guilds g ON g.id = i.guild_id JOIN users u ON u.id = i.invited_by
      WHERE i.user_id = ? AND g.company_id = ? AND g.join_policy <> 'closed'`,
    [user.id, user.companyId],
  )
  return {
    myGuildId: mine?.guild_id ?? null,
    guilds: rows.map(r => ({ id: r.id, name: r.name, tag: r.tag, color: r.color, policy: r.join_policy as GuildPolicy, ownerName: r.owner_name, members: Number(r.members) })),
    invites: invites.map(r => ({ guildId: r.id, name: r.name, tag: r.tag, color: r.color, invitedBy: r.invited_by })),
  }
})
