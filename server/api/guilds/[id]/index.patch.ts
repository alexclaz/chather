import type { RowDataPacket } from '~~/server/utils/db'

/** Owner edits name, tag and color. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  if (guild.owner_id !== user.id) throw createError({ statusCode: 403, message: serverT('social.err.ownerEdit') })
  const input = cleanGuildInput(await readBody(event))
  const db = await useDb()
  const [dup] = await db.query<RowDataPacket[]>('SELECT id FROM guilds WHERE company_id = ? AND id <> ? AND (name = ? OR tag = ?)', [user.companyId, guild.id, input.name, input.tag])
  if (dup.length) throw createError({ statusCode: 409, message: serverT('social.err.guildDup') })
  await db.execute('UPDATE guilds SET name = ?, tag = ?, color = ?, join_policy = ? WHERE id = ?', [input.name, input.tag, input.color, input.policy, guild.id])
  // Closed: pending invites stop being valid
  if (input.policy === 'closed') await db.execute('DELETE FROM guild_invites WHERE guild_id = ?', [guild.id])
  await refreshGuildMembers(guild.id, { id: guild.id, name: input.name, tag: input.tag, color: input.color })
  return { ok: true }
})
