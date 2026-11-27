import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event): Promise<AdminUserRow[]> => {
  const me = await requireAdmin(event)
  const q = getQuery(event)
  const companyId = q.companyId ? Number(q.companyId) : null
  if (companyId) assertCompanyAccess(me, companyId)
  const filter = me.role === 'superadmin' ? (companyId ? 'WHERE u.company_id = ?' : '') : 'WHERE u.company_id = ?'
  const params = me.role === 'superadmin' ? (companyId ? [companyId] : []) : [me.companyId]
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.name, u.email, u.role, u.blocked, u.company_id, u.last_seen_at, u.created_at, c.name AS company_name
       FROM users u LEFT JOIN companies c ON c.id = u.company_id
       ${filter} ORDER BY u.name`,
    params,
  )
  const online = rtOnlineUserIds()
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    blocked: !!r.blocked,
    companyId: r.company_id,
    companyName: r.company_name,
    online: online.has(r.id),
    lastSeenAt: r.last_seen_at ? new Date(r.last_seen_at).getTime() : null,
    createdAt: new Date(r.created_at).getTime(),
  }))
})
