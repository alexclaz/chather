/** Leader (or admin) disbands the guild. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  const isAdmin = user.role === 'admin' || user.role === 'superadmin'
  if (guild.owner_id !== user.id && !isAdmin) throw createError({ statusCode: 403, message: serverT('social.err.ownerDisband') })
  await refreshGuildMembers(guild.id, null)
  const db = await useDb()
  await db.execute('DELETE FROM guilds WHERE id = ?', [guild.id])
  return { ok: true }
})
