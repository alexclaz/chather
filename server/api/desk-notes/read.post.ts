export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const db = await useDb()
  await db.execute(`UPDATE desk_notes SET read_at = ${db.now} WHERE to_user_id = ? AND read_at IS NULL`, [user.id])
  rtSetUnreadNotes(user.id, 0)
  return { ok: true }
})
