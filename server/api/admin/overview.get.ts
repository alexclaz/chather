import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT c.id, c.name, c.allowed_domains, c.active, c.created_at, COUNT(u.id) AS users
       FROM companies c LEFT JOIN users u ON u.company_id = c.id
      ${me.role === 'superadmin' ? '' : 'WHERE c.id = ?'}
      GROUP BY c.id ORDER BY c.name`,
    me.role === 'superadmin' ? [] : [me.companyId],
  )
  const online = rtOnlineCounts()
  return {
    me: { id: me.id, role: me.role, companyId: me.companyId },
    companies: rows.map(r => ({
      id: r.id,
      name: r.name,
      domains: String(r.allowed_domains || '').split(',').filter(Boolean),
      active: !!r.active,
      users: Number(r.users),
      online: online[r.id] ?? 0,
      createdAt: new Date(r.created_at).getTime(),
    })),
  }
})
