import { randomBytes } from 'node:crypto'
import type { RowDataPacket } from '~~/server/utils/db'
import type { User } from '#auth-utils'

export interface AdminUserRow {
  id: number
  name: string
  email: string
  role: Role
  blocked: boolean
  companyId: number | null
  companyName: string | null
  online: boolean
  lastSeenAt: number | null
  createdAt: number
}

export function tempPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return [...randomBytes(12)].map(b => alphabet[b % alphabet.length]).join('')
}

/** Fetches the target user, ensuring the admin is allowed to modify them. */
export async function loadManageableUser(actor: User, id: number): Promise<RowDataPacket> {
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM users WHERE id = ?', [id])
  const target = rows[0]
  if (!target) throw createError({ statusCode: 404, message: serverT('admin.err.userNotFound') })
  if (actor.role !== 'superadmin') {
    if (target.company_id !== actor.companyId) throw createError({ statusCode: 404, message: serverT('admin.err.userNotFound') })
    if (target.role === 'superadmin') throw createError({ statusCode: 403, message: serverT('admin.err.editSuper') })
  }
  return target
}

export async function countSuperadmins(): Promise<number> {
  const db = await useDb()
  const [[row]] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin' AND blocked = 0`) as any
  return Number(row.n)
}

/** Company the admin can manage (superadmin: any). */
export function assertCompanyAccess(actor: User, companyId: number) {
  if (actor.role !== 'superadmin' && actor.companyId !== companyId) {
    throw createError({ statusCode: 403, message: serverT('admin.err.manageOwnCompany') })
  }
}

export function cleanRole(v: unknown, actor: User): Role {
  const role = String(v) as Role
  if (!ROLES.includes(role)) throw createError({ statusCode: 400, message: serverT('admin.err.invalidRole') })
  if (role === 'superadmin' && actor.role !== 'superadmin') throw createError({ statusCode: 403, message: serverT('admin.err.createSuper') })
  return role
}
