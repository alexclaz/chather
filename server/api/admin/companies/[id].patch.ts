import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  assertCompanyAccess(me, id)
  const body = await readBody(event)
  const db = await useDb()
  const [[company]] = await db.query<RowDataPacket[]>('SELECT * FROM companies WHERE id = ?', [id]) as any
  if (!company) throw createError({ statusCode: 404, message: serverT('admin.err.companyNotFound') })

  const name = body?.name !== undefined ? String(body.name).trim().slice(0, 120) : company.name
  if (name.length < 2) throw createError({ statusCode: 400, message: serverT('admin.err.companyName') })
  const domains = body?.domains !== undefined ? parseDomains(body.domains).join(',') : company.allowed_domains
  let active = !!company.active
  if (body?.active !== undefined) {
    // Only the superadmin can activate/deactivate companies (and not their own)
    if (me.role !== 'superadmin') throw createError({ statusCode: 403, message: serverT('admin.err.toggleCompany') })
    if (!body.active && id === me.companyId) throw createError({ statusCode: 400, message: serverT('admin.err.deactivateOwnCompany') })
    active = !!body.active
  }
  await db.execute('UPDATE companies SET name = ?, allowed_domains = ?, active = ? WHERE id = ?', [name, domains, active ? 1 : 0, id])

  if (!active && company.active) {
    // Deactivated: kicks anyone who is online
    const [users] = await db.query<RowDataPacket[]>(`SELECT id FROM users WHERE company_id = ? AND role <> 'superadmin'`, [id])
    for (const u of users) {
      invalidateUser(u.id)
      rtKickUser(u.id, 'admin.err.companyDeactivated')
    }
  }
  return { ok: true }
})
