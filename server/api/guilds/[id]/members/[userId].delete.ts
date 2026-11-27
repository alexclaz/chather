/** Leader removes a member. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  const target = Number(getRouterParam(event, 'userId'))
  if (guild.owner_id !== user.id) throw createError({ statusCode: 403, message: serverT('social.err.ownerKick') })
  if (target === user.id) throw createError({ statusCode: 400, message: serverT('social.err.useLeave') })
  const db = await useDb()
  await db.execute('DELETE FROM guild_members WHERE user_id = ? AND guild_id = ?', [target, guild.id])
  rtSetGuild(target, null)
  return { ok: true }
})
