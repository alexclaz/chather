import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'

/** Creates a user (invite) in the default company. */
export default defineEventHandler(async (event) => {
  const me = await requireAdmin(event)
  const body = await readBody(event)
  const name = cleanName(body?.name)
  const email = cleanEmail(body?.email)
  const role = body?.role ? cleanRole(body.role, me) : 'member'
  const password = body?.password ? String(body.password) : tempPassword()
  if (password.length < 8) throw createError({ statusCode: 400, message: serverT('admin.err.shortPassword') })

  const db = await useDb()
  const companyId = await defaultCompanyId(db)
  const [existing] = await db.query<RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email])
  if (existing.length) throw createError({ statusCode: 409, message: serverT('admin.err.emailTaken') })

  const pick = (n: number) => Math.floor(Math.random() * n)
  const [res] = await db.execute<ResultSetHeader>(
    `INSERT INTO users (name, email, password_hash, color, hair, skin, hair_style, outfit, company_id, role)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, email, await hashPassword(password), AVATAR_COLORS[pick(AVATAR_COLORS.length)]!, pick(HAIR_COLORS.length), pick(SKIN_TONES.length), pick(AVATAR_LIMITS.hairStyles), pick(AVATAR_LIMITS.regularOutfits), companyId, role],
  )
  // The password is only returned when it was generated here (so the admin can pass it on)
  return { id: res.insertId, tempPassword: body?.password ? undefined : password }
})
