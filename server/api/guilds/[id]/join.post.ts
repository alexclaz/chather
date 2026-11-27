import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  if (guild.join_policy === 'closed') throw createError({ statusCode: 403, message: serverT('social.err.guildClosed') })
  if (guild.join_policy === 'invite') {
    const db = await useDb()
    const [invite] = await db.query<RowDataPacket[]>('SELECT 1 FROM guild_invites WHERE guild_id = ? AND user_id = ?', [guild.id, user.id])
    if (!invite.length) throw createError({ statusCode: 403, message: serverT('social.err.guildInviteOnly') })
  }
  await joinGuild(user.id, guild)
  rtGuildBroadcast(guild.id, { t: 'toast', kind: 'guildJoin', key: 'social.toast.guildJoin', params: { name: user.name, tag: guild.tag } }, user.id)
  return { ok: true }
})
