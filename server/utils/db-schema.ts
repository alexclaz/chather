// No imports: this file is also loaded directly by scripts/mysql-to-sqlite.mjs.

/** UTC date/time in ISO-8601 with milliseconds (JS parses this with `new Date()` without timezone errors). */
export const NOW_SQL = `strftime('%Y-%m-%dT%H:%M:%fZ','now')`

// Text that used to be utf8mb4_unicode_ci (case-insensitive) gets COLLATE NOCASE.
export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE,
    -- domains allowed to sign up, comma-separated (e.g. "empresa.com,empresa.com.br")
    allowed_domains TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#e83a5a',
    hair INTEGER NOT NULL DEFAULT 0,
    skin INTEGER NOT NULL DEFAULT 0,
    hair_style INTEGER NOT NULL DEFAULT 0,
    outfit INTEGER NOT NULL DEFAULT 0,
    accessory INTEGER NOT NULL DEFAULT 0,
    pet INTEGER NOT NULL DEFAULT 0,
    pet_style INTEGER NOT NULL DEFAULT 0,
    company_id INTEGER NULL,
    role TEXT NOT NULL DEFAULT 'member',
    blocked INTEGER NOT NULL DEFAULT 0,
    last_x INTEGER NULL,
    last_y INTEGER NULL,
    last_seen_at TEXT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    company_id INTEGER NULL,
    guild_id INTEGER NULL,
    to_user_id INTEGER NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_created ON messages (created_at)`,
  `CREATE TABLE IF NOT EXISTS desks (
    company_id INTEGER NOT NULL,
    desk_id TEXT NOT NULL,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    locked INTEGER NOT NULL DEFAULT 0,
    style TEXT NULL,
    claimed_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    PRIMARY KEY (company_id, desk_id)
  )`,
  `CREATE TABLE IF NOT EXISTS notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    color TEXT NOT NULL,
    company_id INTEGER NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notices_created ON notices (created_at)`,
  `CREATE TABLE IF NOT EXISTS desk_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    read_at TEXT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_desk_notes_to ON desk_notes (to_user_id, read_at)`,
  `CREATE TABLE IF NOT EXISTS guilds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name TEXT NOT NULL COLLATE NOCASE,
    tag TEXT NOT NULL COLLATE NOCASE,
    color TEXT NOT NULL,
    owner_id INTEGER NOT NULL,
    join_policy TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    UNIQUE (company_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS guild_members (
    user_id INTEGER NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    joined_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_guild_members_guild ON guild_members (guild_id)`,
  `CREATE TABLE IF NOT EXISTS guild_invites (
    guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invited_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    PRIMARY KEY (guild_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_guild_invites_user ON guild_invites (user_id)`,
  `CREATE TABLE IF NOT EXISTS guild_notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    color TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_guild_notices_guild ON guild_notices (guild_id, id)`,
]

/** Tables in the order they can be populated while respecting foreign keys. */
export const TABLES = [
  'companies', 'users', 'messages', 'desks', 'notices', 'desk_notes',
  'guilds', 'guild_members', 'guild_invites', 'guild_notices',
]
