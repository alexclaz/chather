import type { ResultSetHeader } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  await requireSuperadmin(event)
  const body = await readBody(event)
  const name = String(body?.name ?? '').trim().slice(0, 120)
  if (name.length < 2) throw createError({ statusCode: 400, message: serverT('admin.err.companyName') })
  const domains = parseDomains(body?.domains ?? '')
  const db = await useDb()
  const [res] = await db.execute<ResultSetHeader>('INSERT INTO companies (name, allowed_domains) VALUES (?, ?)', [name, domains.join(',')])
  return { id: res.insertId }
})
