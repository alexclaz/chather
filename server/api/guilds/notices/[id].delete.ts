import type { ResultSetHeader } from '~~/server/utils/db'

/** Author or guild leader removes the notice. */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  const [res] = await db.execute<ResultSetHeader>(
    `DELETE FROM guild_notices
      WHERE id = ? AND (user_id = ? OR guild_id IN (SELECT id FROM guilds WHERE owner_id = ?))
        AND guild_id IN (SELECT id FROM guilds WHERE company_id = ?)`,
    [id, user.id, user.id, user.companyId],
  )
  if (!res.affectedRows) throw createError({ statusCode: 404, message: serverT('social.err.noticeNotFound') })
  return { ok: true }
})
