export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  const target = await loadManageableUser(me, id)
  const body = await readBody(event)
  const self = id === me.id

  const name = body?.name !== undefined ? cleanName(body.name) : target.name
  let role: Role = target.role
  if (body?.role !== undefined) {
    role = cleanRole(body.role, me)
    if (self && role !== me.role) throw createError({ statusCode: 400, message: serverT('admin.err.selfRole') })
    if (target.role === 'superadmin' && role !== 'superadmin' && (await countSuperadmins()) <= 1) {
      throw createError({ statusCode: 400, message: serverT('admin.err.lastSuper') })
    }
  }
  let blocked = !!target.blocked
  if (body?.blocked !== undefined) {
    if (self) throw createError({ statusCode: 400, message: serverT('admin.err.selfBlock') })
    blocked = !!body.blocked
    if (blocked && target.role === 'superadmin' && (await countSuperadmins()) <= 1) {
      throw createError({ statusCode: 400, message: serverT('admin.err.lastSuper') })
    }
  }
  let companyId: number = target.company_id
  if (body?.companyId !== undefined && Number(body.companyId) !== target.company_id) {
    if (me.role !== 'superadmin') throw createError({ statusCode: 403, message: serverT('admin.err.moveUsers') })
    companyId = Number(body.companyId)
  }

  const db = await useDb()
  await db.execute('UPDATE users SET name = ?, role = ?, blocked = ?, company_id = ? WHERE id = ?', [name, role, blocked ? 1 : 0, companyId, id])
  invalidateUser(id)

  if (blocked && !target.blocked) rtKickUser(id, 'admin.err.accountBlocked')
  if (companyId !== target.company_id) {
    // Changed company: desk and guild belonged to the old company
    await db.execute('DELETE FROM desks WHERE user_id = ?', [id])
    await db.execute('DELETE FROM guild_members WHERE user_id = ?', [id])
    rtKickUser(id, 'admin.err.movedCompany')
  }
  return { ok: true }
})
