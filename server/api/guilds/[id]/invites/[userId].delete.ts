/** Leader cancels an invite, or the invitee declines it. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  const targetId = Number(getRouterParam(event, 'userId'))
  if (targetId !== user.id && guild.owner_id !== user.id) throw createError({ statusCode: 403, message: serverT('social.err.noPermission') })
  const db = await useDb()
  await db.execute('DELETE FROM guild_invites WHERE guild_id = ? AND user_id = ?', [guild.id, targetId])
  return { ok: true }
})
