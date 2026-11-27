/** Container healthcheck. Always 200 while the process is up; reports the database state. */
export default defineEventHandler(async () => {
  let db = false
  try {
    const pool = await useDb()
    await pool.query('SELECT 1')
    db = true
  }
  catch { /* database is down: the app keeps responding */ }
  return { ok: true, db }
})
