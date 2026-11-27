import mysql from 'mysql2/promise'
import type { RowDataPacket } from 'mysql2'
import type { Db, Param } from './db'

class MysqlDb implements Db {
  readonly dialect = 'mysql' as const
  readonly now = 'NOW()'
  readonly insertIgnore = 'INSERT IGNORE INTO'

  constructor(private pool: mysql.Pool) {}

  async query<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]> {
    return [(await this.pool.query(sql, params))[0] as T]
  }

  async execute<T = RowDataPacket[]>(sql: string, params?: Param[]): Promise<[T]> {
    return [(await this.pool.execute(sql, params as any))[0] as T]
  }
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS companies (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    -- domains allowed to sign up, comma-separated (e.g. "empresa.com,empresa.com.br")
    allowed_domains VARCHAR(1000) NOT NULL DEFAULT '',
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    color CHAR(7) NOT NULL DEFAULT '#e83a5a',
    hair TINYINT UNSIGNED NOT NULL DEFAULT 0,
    skin TINYINT UNSIGNED NOT NULL DEFAULT 0,
    hair_style TINYINT UNSIGNED NOT NULL DEFAULT 0,
    outfit TINYINT UNSIGNED NOT NULL DEFAULT 0,
    accessory TINYINT UNSIGNED NOT NULL DEFAULT 0,
    pet TINYINT UNSIGNED NOT NULL DEFAULT 0,
    pet_style TINYINT UNSIGNED NOT NULL DEFAULT 0,
    company_id INT UNSIGNED NULL,
    role VARCHAR(16) NOT NULL DEFAULT 'member',
    blocked TINYINT(1) NOT NULL DEFAULT 0,
    last_x SMALLINT NULL,
    last_y SMALLINT NULL,
    last_seen_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS messages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    text VARCHAR(1000) NOT NULL,
    company_id INT UNSIGNED NULL,
    guild_id INT UNSIGNED NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_messages_created (created_at),
    CONSTRAINT fk_messages_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS desks (
    company_id INT UNSIGNED NOT NULL,
    desk_id VARCHAR(32) NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    locked TINYINT(1) NOT NULL DEFAULT 0,
    style VARCHAR(255) NULL,
    claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (company_id, desk_id),
    UNIQUE KEY uq_desks_user (user_id),
    CONSTRAINT fk_desks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS notices (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    text VARCHAR(500) NOT NULL,
    color CHAR(7) NOT NULL,
    company_id INT UNSIGNED NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_notices_created (created_at),
    CONSTRAINT fk_notices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS desk_notes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    to_user_id INT UNSIGNED NOT NULL,
    from_user_id INT UNSIGNED NOT NULL,
    text VARCHAR(500) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    read_at TIMESTAMP NULL,
    KEY idx_desk_notes_to (to_user_id, read_at),
    CONSTRAINT fk_desk_notes_to FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_desk_notes_from FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS guilds (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    company_id INT UNSIGNED NOT NULL,
    name VARCHAR(40) NOT NULL,
    tag VARCHAR(5) NOT NULL,
    color CHAR(7) NOT NULL,
    owner_id INT UNSIGNED NOT NULL,
    join_policy VARCHAR(8) NOT NULL DEFAULT 'open',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_guilds_name (company_id, name),
    CONSTRAINT fk_guilds_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS guild_members (
    user_id INT UNSIGNED NOT NULL PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_guild_members_guild (guild_id),
    CONSTRAINT fk_gm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_gm_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS guild_invites (
    guild_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    invited_by INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (guild_id, user_id),
    KEY idx_guild_invites_user (user_id),
    CONSTRAINT fk_gi_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_gi_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS guild_notices (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    guild_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    text VARCHAR(500) NOT NULL,
    color CHAR(7) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_guild_notices_guild (guild_id, id),
    CONSTRAINT fk_gn_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
    CONSTRAINT fk_gn_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
]

export async function createMysqlDb(): Promise<Db> {
  const cfg = useRuntimeConfig().mysql
  const base = {
    host: cfg.host,
    port: Number(cfg.port),
    user: cfg.user,
    password: cfg.pass,
    timezone: 'Z',
    charset: 'utf8mb4',
  }
  const dbName = String(cfg.database).replace(/[^\w$]/g, '')

  const conn = await mysql.createConnection(base)
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  await conn.end()

  const pool = mysql.createPool({ ...base, database: dbName, connectionLimit: 10, waitForConnections: true })
  pool.pool.on('connection', (c) => {
    c.query(`SET time_zone = '+00:00'`)
  })
  for (const stmt of SCHEMA) await pool.query(stmt)

  // Incremental migrations (databases created before the columns existed)
  const [cols] = await pool.query<RowDataPacket[]>(
    `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?`,
    [dbName],
  )
  const have = new Set(cols.map(c => `${c.TABLE_NAME}.${c.COLUMN_NAME}`))
  const ensure = async (table: string, column: string, ddl: string) => {
    if (!have.has(`${table}.${column}`)) await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`)
  }
  await ensure('users', 'hair', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'skin', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'hair_style', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'outfit', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'accessory', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'pet', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('users', 'pet_style', 'TINYINT UNSIGNED NOT NULL DEFAULT 0')
  await ensure('desks', 'locked', 'TINYINT(1) NOT NULL DEFAULT 0')
  await ensure('desks', 'style', 'VARCHAR(255) NULL')
  // multi-company
  await ensure('users', 'company_id', 'INT UNSIGNED NULL')
  await ensure('users', 'role', "VARCHAR(16) NOT NULL DEFAULT 'member'")
  await ensure('users', 'blocked', 'TINYINT(1) NOT NULL DEFAULT 0')
  await ensure('messages', 'company_id', 'INT UNSIGNED NULL')
  await ensure('notices', 'company_id', 'INT UNSIGNED NULL')
  await ensure('desks', 'company_id', 'INT UNSIGNED NULL')
  await ensure('messages', 'guild_id', 'INT UNSIGNED NULL')
  await ensure('messages', 'to_user_id', 'INT UNSIGNED NULL')
  await ensure('guilds', 'join_policy', "VARCHAR(8) NOT NULL DEFAULT 'open'")
  await migrateToCompanies(pool, dbName)
  // Open space got a central aisle: the 5th column of islands (chairs at x=24) moved to x=28
  await pool.query(`UPDATE desks SET desk_id = CONCAT('mesa-28-', SUBSTRING(desk_id, 9)) WHERE desk_id LIKE 'mesa-24-%'`)
  return new MysqlDb(pool)
}

/**
 * Multi-company migration: old databases get a default company with all
 * the current data, and the first user becomes superadmin.
 */
async function migrateToCompanies(db: mysql.Pool, dbName: string) {
  const count = async (sql: string) => Number(((await db.query<RowDataPacket[]>(sql))[0][0] as RowDataPacket).n)

  if ((await count('SELECT COUNT(*) AS n FROM companies')) === 0 && (await count('SELECT COUNT(*) AS n FROM users')) > 0) {
    const [res] = await db.query<mysql.ResultSetHeader>(`INSERT INTO companies (name) VALUES ('Minha Empresa')`)
    console.log('[db] default company created for the existing data')
    await db.query('UPDATE users SET company_id = ? WHERE company_id IS NULL', [res.insertId])
  }
  for (const table of ['messages', 'notices', 'desks']) {
    await db.query(`UPDATE ${table} t JOIN users u ON u.id = t.user_id SET t.company_id = u.company_id WHERE t.company_id IS NULL`)
  }
  if ((await count(`SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin'`)) === 0) {
    await db.query(`UPDATE users SET role = 'superadmin' ORDER BY id LIMIT 1`)
  }

  // desks: primary key becomes (company, desk)
  const [pk] = await db.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'desks' AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION`,
    [dbName],
  )
  if (pk.map(r => r.COLUMN_NAME).join(',') !== 'company_id,desk_id') {
    await db.query('DELETE FROM desks WHERE company_id IS NULL')
    await db.query('ALTER TABLE desks MODIFY company_id INT UNSIGNED NOT NULL, DROP PRIMARY KEY, ADD PRIMARY KEY (company_id, desk_id)')
    console.log('[db] desks table migrated to key (company_id, desk_id)')
  }
}

