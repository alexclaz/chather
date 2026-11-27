import type { H3Event } from 'h3'
import type { RowDataPacket } from '~~/server/utils/db'
import type { User } from '#auth-utils'

/**
 * "Live" user read from the database: the session (sealed cookie) cannot be revoked,
 * so role, company and blocked status always come from here (with a short cache).
 */
const cache = new Map<number, { at: number, user: User | null }>()
const TTL = 5000

export function invalidateUser(id: number) {
  cache.delete(id)
}

export async function loadActiveUser(id: number): Promise<User | null> {
  const hit = cache.get(id)
  if (hit && Date.now() - hit.at < TTL) return hit.user
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.*, c.active AS company_active
       FROM users u LEFT JOIN companies c ON c.id = u.company_id
      WHERE u.id = ?`,
    [id],
  )
  const r = rows[0]
  let user: User | null = null
  if (r && !r.blocked && r.company_id && (r.role === 'superadmin' || r.company_active)) user = sessionUserFromRow(r)
  cache.set(id, { at: Date.now(), user })
  return user
}

export async function requireActiveUser(event: H3Event): Promise<User> {
  const { user } = await requireUserSession(event)
  const fresh = await loadActiveUser(user.id)
  if (!fresh) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, message: serverT('auth.error.deactivated') })
  }
  return fresh
}

/** Company admin or superadmin. */
export async function requireAdmin(event: H3Event): Promise<User> {
  const user = await requireActiveUser(event)
  if (user.role !== 'admin' && user.role !== 'superadmin') throw createError({ statusCode: 403, message: serverT('err.adminOnly') })
  return user
}

export async function requireSuperadmin(event: H3Event): Promise<User> {
  const user = await requireActiveUser(event)
  if (user.role !== 'superadmin') throw createError({ statusCode: 403, message: serverT('err.superadminOnly') })
  return user
}
