// Copies the data from MySQL (NUXT_MYSQL_* from .env) into the app's SQLite file.
// Only READS from MySQL (SELECT). Usage:
//   npm run db:import-mysql                 # writes to NUXT_SQLITE_PATH or .data/chather.db
//   npm run db:import-mysql -- --replace    # deletes the target SQLite file first
//   npm run db:import-mysql -- --out=/path/chather.db
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import mysql from 'mysql2/promise'
import { SCHEMA, TABLES } from '../server/utils/db-schema.ts'

const args = process.argv.slice(2)
const replace = args.includes('--replace')
const outArg = args.find(a => a.startsWith('--out='))?.slice(6)
const out = resolve(outArg || process.env.NUXT_SQLITE_PATH || '.data/chather.db')

const env = process.env
const conn = await mysql.createConnection({
  host: env.NUXT_MYSQL_HOST,
  port: Number(env.NUXT_MYSQL_PORT || 3306),
  user: env.NUXT_MYSQL_USER,
  password: env.NUXT_MYSQL_PASS,
  database: env.NUXT_MYSQL_DATABASE || 'chather',
  timezone: 'Z',
  dateStrings: false,
})

if (replace) for (const ext of ['', '-wal', '-shm']) rmSync(out + ext, { force: true })
mkdirSync(dirname(out), { recursive: true })
const existed = existsSync(out)
const db = new DatabaseSync(out)
db.exec('PRAGMA journal_mode = WAL')
for (const stmt of SCHEMA) db.exec(stmt)

for (const t of TABLES) {
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()
  if (n > 0) {
    console.error(`Destination already has data (${t}: ${n} rows). Use --replace to recreate the file.`)
    process.exit(1)
  }
}

const cell = v => (v instanceof Date ? v.toISOString() : typeof v === 'boolean' ? Number(v) : v)

db.exec('PRAGMA foreign_keys = OFF')
db.exec('BEGIN')
try {
  for (const t of TABLES) {
    const [rows] = await conn.query(`SELECT * FROM \`${t}\``)
    const cols = db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name)
    const use = rows.length ? cols.filter(c => c in rows[0]) : cols
    const ins = db.prepare(`INSERT INTO ${t} (${use.join(', ')}) VALUES (${use.map(() => '?').join(', ')})`)
    for (const r of rows) ins.run(...use.map(c => cell(r[c]) ?? null))
    const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()
    console.log(`${t.padEnd(14)} mysql=${rows.length} sqlite=${n}${rows.length === n ? '' : '  <-- MISMATCH'}`)
  }
  db.exec('COMMIT')
}
catch (err) {
  db.exec('ROLLBACK')
  throw err
}
finally {
  await conn.end()
}

const bad = db.prepare('PRAGMA foreign_key_check').all()
if (bad.length) console.warn(`Warning: ${bad.length} orphan row(s) (foreign key):`, bad.slice(0, 10))
console.log(`Done: ${out}${existed ? ' (file already existed)' : ''}`)
