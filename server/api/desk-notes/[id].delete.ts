import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  // Only the recipient can delete the note
  const [res] = await db.execute<ResultSetHeader>('DELETE FROM desk_notes WHERE id = ? AND to_user_id = ?', [id, user.id])
  if (!res.affectedRows) throw createError({ statusCode: 404, message: serverT('social.err.deskNoteNotFound') })
  const [[row]] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM desk_notes WHERE to_user_id = ? AND read_at IS NULL', [user.id])
  rtSetUnreadNotes(user.id, Number(row?.n ?? 0))
  return { ok: true }
})
