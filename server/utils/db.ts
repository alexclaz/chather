export type RowDataPacket = Record<string, any>
export interface ResultSetHeader {
  insertId: number
  affectedRows: number
}
export type Param = string | number | boolean | bigint | Date | null | undefined

/**
 * Single interface for both databases (SQLite or MySQL). `query`/`execute` return `[rows]` for SELECT
 * and `[{ insertId, affectedRows }]` for everything else. What differs between dialects comes from here.
 */
export interface Db {
  readonly dialect: 'sqlite' | 'mysql'
  /** SQL expression for the current UTC date/time. */
  readonly now: string
  /** INSERT prefix that ignores duplicate keys. */
  readonly insertIgnore: string
  query<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]>
  execute<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]>
}

let ready: Promise<Db> | null = null

/** NUXT_DB_DRIVER=sqlite|mysql. Without it: MySQL if NUXT_MYSQL_HOST is set, otherwise SQLite. */
function pickDriver(): 'sqlite' | 'mysql' {
  const cfg = useRuntimeConfig()
  const chosen = String(cfg.dbDriver || '').toLowerCase()
  if (chosen === 'sqlite' || chosen === 'mysql') return chosen
  if (chosen) throw new Error(`Invalid NUXT_DB_DRIVER: "${chosen}" (use sqlite or mysql)`)
  return cfg.mysql.host ? 'mysql' : 'sqlite'
}

async function init(): Promise<Db> {
  const driver = pickDriver()
  console.log(`[db] driver: ${driver}`)
  // dynamic import: SQLite users do not load mysql2, and vice versa
  return driver === 'mysql' ? (await import('./db-mysql')).createMysqlDb() : (await import('./db-sqlite')).createSqliteDb()
}

/** Application database; on the first call it opens the connection and creates/migrates the tables. */
export function useDb(): Promise<Db> {
  ready ??= init().catch((err) => {
    ready = null
    throw err
  })
  return ready
}

/** Default company (the first one created): every new signup joins it. Creates it if it does not exist yet. */
export async function defaultCompanyId(db: Db): Promise<number> {
  const [[first]] = await db.query<RowDataPacket[]>('SELECT id FROM companies ORDER BY id LIMIT 1') as any
  if (first) return first.id
  const [res] = await db.execute<ResultSetHeader>(`INSERT INTO companies (name) VALUES ('Minha Empresa')`)
  return res.insertId
}
