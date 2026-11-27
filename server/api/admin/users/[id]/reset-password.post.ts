export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  await loadManageableUser(me, id)
  const password = tempPassword()
  const db = await useDb()
  await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), id])
  return { tempPassword: password }
})
