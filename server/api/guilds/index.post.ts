import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const input = cleanGuildInput(await readBody(event))
  const db = await useDb()
  const [already] = await db.query<RowDataPacket[]>('SELECT 1 FROM guild_members WHERE user_id = ?', [user.id])
  if (already.length) throw createError({ statusCode: 409, message: serverT('social.err.alreadyInGuild') })
  const [dup] = await db.query<RowDataPacket[]>('SELECT id FROM guilds WHERE company_id = ? AND (name = ? OR tag = ?)', [user.companyId, input.name, input.tag])
  if (dup.length) throw createError({ statusCode: 409, message: serverT('social.err.guildDup') })
  const [res] = await db.execute<ResultSetHeader>(
    'INSERT INTO guilds (company_id, name, tag, color, owner_id, join_policy) VALUES (?, ?, ?, ?, ?, ?)',
    [user.companyId, input.name, input.tag, input.color, user.id, input.policy],
  )
  await joinGuild(user.id, { id: res.insertId, name: input.name, tag: input.tag, color: input.color } as any)
  return { id: res.insertId }
})
