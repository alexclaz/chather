import type { ResultSetHeader } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  // The author removes the notice; admins can also moderate the company board
  const isAdmin = user.role === 'admin' || user.role === 'superadmin'
  const [res] = await db.execute<ResultSetHeader>(
    `DELETE FROM notices WHERE id = ? AND company_id = ? AND (user_id = ? OR ?)`,
    [id, user.companyId, user.id, isAdmin ? 1 : 0],
  )
  if (!res.affectedRows) throw createError({ statusCode: 404, message: serverT('social.err.noticeNotFound') })
  rtBroadcast(user.companyId, { t: 'notice', action: 'remove', id })
  return { ok: true }
})
