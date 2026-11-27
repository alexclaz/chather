import type { RowDataPacket } from '~~/server/utils/db'

/** Leader invites someone from the company. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  if (guild.owner_id !== user.id) throw createError({ statusCode: 403, message: serverT('social.err.ownerInvite') })
  if (guild.join_policy === 'closed') throw createError({ statusCode: 400, message: serverT('social.err.guildClosedInvite') })
  const targetId = Number((await readBody(event))?.userId)
  const db = await useDb()
  const [[target]] = await db.query<RowDataPacket[]>('SELECT id, name FROM users WHERE id = ? AND company_id = ? AND blocked = 0', [targetId, user.companyId]) as any
  if (!target) throw createError({ statusCode: 404, message: serverT('social.err.personNotFound') })
  const [member] = await db.query<RowDataPacket[]>('SELECT 1 FROM guild_members WHERE user_id = ? AND guild_id = ?', [targetId, guild.id])
  if (member.length) throw createError({ statusCode: 409, message: serverT('social.err.alreadyMember', { name: target.name }) })
  await db.execute(`${db.insertIgnore} guild_invites (guild_id, user_id, invited_by) VALUES (?, ?, ?)`, [guild.id, targetId, user.id])
  rtNotifyUser(targetId, { t: 'toast', key: 'social.toast.invite', params: { name: user.name, tag: guild.tag, guild: guild.name } })
  return { ok: true }
})
