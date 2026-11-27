import { DatabaseSync, type StatementSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Db, Param, ResultSetHeader, RowDataPacket } from './db'
import { NOW_SQL, SCHEMA } from './db-schema'

function bind(params: Param[] = []): (string | number | bigint | null)[] {
  return params.map((v) => {
    if (v === undefined || v === null) return null
    if (typeof v === 'boolean') return v ? 1 : 0
    if (v instanceof Date) return v.toISOString()
    return v
  })
}

/**
 * SQLite database (single file). Keeps the interface the code already used with mysql2:
 * `query`/`execute` return `[rows]` for SELECT and `[{ insertId, affectedRows }]` for everything else.
 * node:sqlite is synchronous; the API stays asynchronous so callers need no changes.
 */
class SqliteDb implements Db {
  readonly dialect = 'sqlite' as const
  readonly now = NOW_SQL
  readonly insertIgnore = 'INSERT OR IGNORE INTO'

  private stmts = new Map<string, StatementSync>()

  constructor(private raw: DatabaseSync) {}

  private prepare(sql: string): StatementSync {
    let stmt = this.stmts.get(sql)
    if (!stmt) {
      stmt = this.raw.prepare(sql)
      this.stmts.set(sql, stmt)
    }
    return stmt
  }

  async query<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]> {
    const stmt = this.prepare(sql)
    const args = bind(params)
    if (stmt.columns().length > 0) return [stmt.all(...args) as T]
    const r = stmt.run(...args)
    return [{ insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) } as T]
  }

  execute<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]> {
    return this.query<T>(sql, params)
  }
}

export async function createSqliteDb(): Promise<Db> {
  const file = resolve(String(useRuntimeConfig().sqlite.path))
  mkdirSync(dirname(file), { recursive: true })
  const raw = new DatabaseSync(file)
  raw.exec('PRAGMA journal_mode = WAL')
  raw.exec('PRAGMA synchronous = NORMAL')
  raw.exec('PRAGMA busy_timeout = 5000')
  raw.exec('PRAGMA foreign_keys = ON')
  for (const stmt of SCHEMA) raw.exec(stmt)
  const db = new SqliteDb(raw)
  await bootstrap(db)
  return db
}

/** Ensures a default company when users already exist, and that at least one superadmin exists. */
async function bootstrap(db: Db) {
  const count = async (sql: string) => Number(((await db.query(sql))[0][0] as RowDataPacket).n)

  if ((await count('SELECT COUNT(*) AS n FROM companies')) === 0 && (await count('SELECT COUNT(*) AS n FROM users')) > 0) {
    const [res] = await db.query<ResultSetHeader>(`INSERT INTO companies (name) VALUES ('Minha Empresa')`)
    console.log('[db] default company created for the existing data')
    await db.query('UPDATE users SET company_id = ? WHERE company_id IS NULL', [res.insertId])
  }
  if ((await count(`SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin'`)) === 0) {
    await db.query(`UPDATE users SET role = 'superadmin' WHERE id = (SELECT MIN(id) FROM users)`)
  }
}

