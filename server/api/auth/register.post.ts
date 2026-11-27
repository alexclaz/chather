import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const name = cleanName(body?.name)
  const email = cleanEmail(body?.email)
  const password = String(body?.password ?? '')
  if (password.length < 8) throw createError({ statusCode: 400, message: serverT('auth.error.shortPassword') })

  const db = await useDb()
  const [existing] = await db.query<RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email])
  if (existing.length) throw createError({ statusCode: 409, message: serverT('auth.error.emailTaken') })

  // Everyone joins the default company; the first signup on the installation becomes superadmin
  const [[{ n: totalUsers }]] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM users') as any
  const companyId = await defaultCompanyId(db)
  const role: Role = Number(totalUsers) === 0 ? 'superadmin' : 'member'

  const pick = (n: number) => Math.floor(Math.random() * n)
  const look = {
    color: AVATAR_COLORS[pick(AVATAR_COLORS.length)]!,
    hair: pick(HAIR_COLORS.length),
    skin: pick(SKIN_TONES.length),
    hairStyle: pick(AVATAR_LIMITS.hairStyles),
    outfit: pick(AVATAR_LIMITS.regularOutfits),
    accessory: Math.random() < 0.3 ? pick(AVATAR_LIMITS.accessories) : 0,
  }
  const hash = await hashPassword(password)
  const [res] = await db.execute<ResultSetHeader>(
    `INSERT INTO users (name, email, password_hash, color, hair, skin, hair_style, outfit, accessory, company_id, role)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, email, hash, look.color, look.hair, look.skin, look.hairStyle, look.outfit, look.accessory, companyId, role],
  )

  await setUserSession(event, {
    user: { id: res.insertId, name, email, ...look, pet: 0, petStyle: 0, role, companyId },
    loggedInAt: Date.now(),
  })
  return { ok: true }
})
