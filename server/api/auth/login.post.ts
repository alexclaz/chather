import type { RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')

  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.*, c.active AS company_active
       FROM users u LEFT JOIN companies c ON c.id = u.company_id
      WHERE u.email = ?`,
    [email],
  )
  const user = rows[0]
  if (!user || !(await verifyPassword(user.password_hash, password))) {
    throw createError({ statusCode: 401, message: serverT('auth.error.badCredentials') })
  }
  if (user.blocked) throw createError({ statusCode: 403, message: serverT('auth.error.blocked') })
  if (user.role !== 'superadmin' && (!user.company_id || !user.company_active)) {
    throw createError({ statusCode: 403, message: serverT('auth.error.companyDisabled') })
  }

  invalidateUser(user.id)
  await setUserSession(event, { user: sessionUserFromRow(user), loggedInAt: Date.now() })
  return { ok: true }
})
