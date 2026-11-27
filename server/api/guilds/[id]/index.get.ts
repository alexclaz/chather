import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  const db = await useDb()
  const [members] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.name, u.color FROM guild_members gm JOIN users u ON u.id = gm.user_id
      WHERE gm.guild_id = ? ORDER BY gm.joined_at`,
    [guild.id],
  )
  const isMember = members.some(m => m.id === user.id)
  let notices: Notice[] = []
  if (isMember) {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT n.id, n.text, n.color, n.created_at, u.id AS user_id, u.name
         FROM guild_notices n JOIN users u ON u.id = n.user_id
        WHERE n.guild_id = ? ORDER BY n.id DESC LIMIT 60`,
      [guild.id],
    )
    notices = rows.map(r => ({ id: r.id, userId: r.user_id, name: r.name, text: r.text, color: r.color, at: new Date(r.created_at).getTime() }))
  }
  let invites: Array<{ id: number, name: string }> = []
  let candidates: Array<{ id: number, name: string }> = []
  if (guild.owner_id === user.id) {
    const [inv] = await db.query<RowDataPacket[]>(
      'SELECT u.id, u.name FROM guild_invites i JOIN users u ON u.id = i.user_id WHERE i.guild_id = ? ORDER BY u.name',
      [guild.id],
    )
    invites = inv.map(r => ({ id: r.id, name: r.name }))
    const [cand] = await db.query<RowDataPacket[]>(
      `SELECT u.id, u.name FROM users u
        WHERE u.company_id = ? AND u.blocked = 0
          AND u.id NOT IN (SELECT user_id FROM guild_members WHERE guild_id = ?)
          AND u.id NOT IN (SELECT user_id FROM guild_invites WHERE guild_id = ?)
        ORDER BY u.name LIMIT 300`,
      [user.companyId, guild.id, guild.id],
    )
    candidates = cand.map(r => ({ id: r.id, name: r.name }))
  }
  const online = rtOnlineUserIds()
  return {
    guild: { ...badgeOf(guild), ownerId: guild.owner_id, policy: guild.join_policy as GuildPolicy },
    invites,
    candidates,
    isMember,
    isOwner: guild.owner_id === user.id,
    members: members.map(m => ({ id: m.id, name: m.name, color: m.color, online: online.has(m.id) })),
    notices,
  }
})
