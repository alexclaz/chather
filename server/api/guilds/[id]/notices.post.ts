import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'

/** Guild board: only members can write and read. */
export default defineEventHandler(async (event): Promise<Notice> => {
  const user = await requireActiveUser(event)
  const guild = await loadGuild(user, Number(getRouterParam(event, 'id')))
  const db = await useDb()
  const [member] = await db.query<RowDataPacket[]>('SELECT 1 FROM guild_members WHERE user_id = ? AND guild_id = ?', [user.id, guild.id])
  if (!member.length) throw createError({ statusCode: 403, message: serverT('social.err.guildBoardMembers') })
  const body = await readBody(event)
  const text = String(body?.text ?? '').trim().slice(0, 500)
  const color = NOTE_COLORS.includes(body?.color) ? String(body.color) : NOTE_COLORS[0]
  if (!text) throw createError({ statusCode: 400, message: serverT('social.err.noticeEmpty') })
  const [res] = await db.execute<ResultSetHeader>('INSERT INTO guild_notices (guild_id, user_id, text, color) VALUES (?, ?, ?, ?)', [guild.id, user.id, text, color])
  rtGuildBroadcast(guild.id, { t: 'toast', kind: 'guildBoard', key: 'social.toast.guildBoard', params: { name: user.name } }, user.id)
  return { id: res.insertId, userId: user.id, name: user.name, text, color, at: Date.now() }
})
