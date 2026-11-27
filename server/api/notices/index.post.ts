import type { ResultSetHeader } from '~~/server/utils/db'

const lastPost = new Map<number, number>()

export default defineEventHandler(async (event): Promise<Notice> => {
  const user = await requireActiveUser(event)
  const body = await readBody(event)
  const text = String(body?.text ?? '').trim().slice(0, 500)
  const color = NOTE_COLORS.includes(body?.color) ? String(body.color) : NOTE_COLORS[0]
  if (!text) throw createError({ statusCode: 400, message: serverT('social.err.noticeEmpty') })

  // In-person: must be near the board
  const pos = rtPositionOf(user.id)
  if (!pos || !nearNoticeBoard(pos.x, pos.y)) throw createError({ statusCode: 403, message: serverT('social.err.noticeFar') })

  const now = Date.now()
  if (now - (lastPost.get(user.id) ?? 0) < 3000) throw createError({ statusCode: 429, message: serverT('social.err.noticeRate') })
  lastPost.set(user.id, now)

  const db = await useDb()
  const [res] = await db.execute<ResultSetHeader>('INSERT INTO notices (user_id, company_id, text, color) VALUES (?, ?, ?, ?)', [user.id, user.companyId, text, color])
  const notice: Notice = { id: res.insertId, userId: user.id, name: user.name, text, color, at: now }
  rtBroadcast(user.companyId, { t: 'notice', action: 'add', notice })
  return notice
})
