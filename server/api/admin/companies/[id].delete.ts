import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const me = await requireSuperadmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (id === me.companyId) throw createError({ statusCode: 400, message: serverT('admin.err.deleteOwnCompany') })
  const db = await useDb()
  const [[row]] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM users WHERE company_id = ?', [id]) as any
  if (Number(row.n) > 0) throw createError({ statusCode: 409, message: serverT('admin.err.companyHasUsers') })
  await db.execute('DELETE FROM companies WHERE id = ?', [id])
  return { ok: true }
})
