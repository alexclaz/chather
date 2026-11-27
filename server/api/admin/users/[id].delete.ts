export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (id === me.id) throw createError({ statusCode: 400, message: serverT('admin.err.selfRemove') })
  const target = await loadManageableUser(me, id)
  if (target.role === 'superadmin' && (await countSuperadmins()) <= 1) throw createError({ statusCode: 400, message: serverT('admin.err.lastSuper') })
  rtKickUser(id, 'admin.err.accountRemoved')
  const db = await useDb()
  // Desks, messages, notices, notes and guilds are removed by cascade
  await db.execute('DELETE FROM users WHERE id = ?', [id])
  invalidateUser(id)
  return { ok: true }
})
