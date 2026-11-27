import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'
import type { User } from '#auth-utils'

export function cleanGuildInput(body: any) {
  const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
  if (name.length < 3) throw createError({ statusCode: 400, message: serverT('social.err.nameShort') })
  const tag = String(body?.tag ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
  if (tag.length < 2) throw createError({ statusCode: 400, message: serverT('social.err.tagInvalid') })
  const policy = (['open', 'invite', 'closed'].includes(body?.policy) ? body.policy : 'open') as GuildPolicy
  return { name, tag, color: cleanColor(body?.color ?? '#e83a5a'), policy }
}

/** Guild in the user's company (404 if it belongs to another company). */
export async function loadGuild(user: User, id: number): Promise<RowDataPacket> {
  const db = await useDb()
  const [[guild]] = await db.query<RowDataPacket[]>('SELECT * FROM guilds WHERE id = ? AND company_id = ?', [id, user.companyId]) as any
  if (!guild) throw createError({ statusCode: 404, message: serverT('social.err.guildNotFound') })
  return guild
}

export function badgeOf(g: RowDataPacket): GuildBadge {
  return { id: g.id, name: g.name, tag: g.tag, color: g.color }
}

/** Live-updates every member's badge (guild edited). */
export async function refreshGuildMembers(guildId: number, badge: GuildBadge | null) {
  const db = await useDb()
  const [members] = await db.query<RowDataPacket[]>('SELECT user_id FROM guild_members WHERE guild_id = ?', [guildId])
  for (const m of members) rtSetGuild(m.user_id, badge)
}

/** Removes the user from their current guild; if they were the owner, hands over leadership or disbands the guild if it is now empty. */
export async function leaveCurrentGuild(userId: number) {
  const db = await useDb()
  const [[gm]] = await db.query<RowDataPacket[]>(
    'SELECT gm.guild_id, g.owner_id FROM guild_members gm JOIN guilds g ON g.id = gm.guild_id WHERE gm.user_id = ?',
    [userId],
  ) as any
  if (!gm) return
  await db.execute('DELETE FROM guild_members WHERE user_id = ?', [userId])
  rtSetGuild(userId, null)
  const [[who]] = await db.query<RowDataPacket[]>('SELECT name FROM users WHERE id = ?', [userId]) as any
  const [[guild]] = await db.query<RowDataPacket[]>('SELECT tag FROM guilds WHERE id = ?', [gm.guild_id]) as any
  if (who && guild) rtGuildBroadcast(gm.guild_id, { t: 'toast', kind: 'guildLeave', key: 'social.toast.guildLeave', params: { name: who.name, tag: guild.tag } }, userId)
  if (gm.owner_id === userId) {
    const [[next]] = await db.query<RowDataPacket[]>('SELECT user_id FROM guild_members WHERE guild_id = ? ORDER BY joined_at LIMIT 1', [gm.guild_id]) as any
    if (next) await db.execute('UPDATE guilds SET owner_id = ? WHERE id = ?', [next.user_id, gm.guild_id])
    else await db.execute('DELETE FROM guilds WHERE id = ?', [gm.guild_id])
  }
}

export async function joinGuild(userId: number, guild: RowDataPacket) {
  await leaveCurrentGuild(userId)
  const db = await useDb()
  await db.execute('DELETE FROM guild_invites WHERE user_id = ? AND guild_id = ?', [userId, guild.id])
  await db.execute<ResultSetHeader>('INSERT INTO guild_members (user_id, guild_id) VALUES (?, ?)', [userId, guild.id])
  rtSetGuild(userId, badgeOf(guild))
}
