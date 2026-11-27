import type { Peer } from 'crossws'
import type { ResultSetHeader, RowDataPacket } from '~~/server/utils/db'
import type { User } from '#auth-utils'
import type { MessageKey } from '#shared/i18n'

/**
 * Real-time state, isolated per company: each company has its own "room"
 * (office) with its own presence, voice connections, desks and arena.
 */

interface Player extends PlayerState {
  peer: Peer
  companyId: number
  lastChatAt: number
  lastCallAt: number
  /** Arena: when each attack becomes available again. */
  cooldowns: Partial<Record<MoveId, number>>
  /** Arena: pending tally to leave the ring with damage, and until when one can leave without it. */
  /** When the wait to leave the ring while hurt ends (0 = not started). */
  ringReadyAt: number
  /** Paintball: when one can shoot again. */
  shotReadyAt: number
  /** Last message received (the client pings every ~20 s). */
  lastSeenAt: number
}

type StoredClaim = Omit<DeskClaim, 'notes'>

interface Room {
  companyId: number
  players: Map<string, Player>
  /** Pairs with an active audio/video connection ("a|b", a < b). */
  links: Set<string>
  /** Claimed desks (deskId → owner). */
  deskClaims: Map<string, StoredClaim>
  claimsLoaded: Promise<void> | null
}

const rooms = new Map<number, Room>()
/** Socket → room (to find the player from the peer). */
const peerRoom = new Map<string, Room>()
/** Sockets still loading data in rtOpen. */
const opening = new Set<string>()
/** Unread notes per person (userId → count). */
const unreadNotes = new Map<number, number>()

const DIRS: Dir[] = ['up', 'down', 'left', 'right']
const STATUSES: PresenceStatus[] = ['available', 'busy', 'away', 'offline']
const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

const linkKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

function roomFor(companyId: number): Room {
  let room = rooms.get(companyId)
  if (!room) {
    room = { companyId, players: new Map(), links: new Set(), deskClaims: new Map(), claimsLoaded: null }
    rooms.set(companyId, room)
  }
  return room
}

function* allPlayers(): Generator<Player> {
  for (const room of rooms.values()) yield* room.players.values()
}

function toPublic(p: Player): PlayerState {
  const { peer: _peer, companyId: _companyId, lastChatAt: _lastChatAt, lastCallAt: _lastCallAt, cooldowns: _cooldowns, ringReadyAt: _ringReadyAt, shotReadyAt: _shotReadyAt, lastSeenAt: _lastSeenAt, ...state } = p
  return state
}

function send(p: Player, msg: ServerMessage) {
  try {
    p.peer.send(JSON.stringify(msg))
  }
  catch { /* socket already closed */ }
}

function broadcast(room: Room, msg: ServerMessage, exceptId?: string) {
  const data = JSON.stringify(msg)
  for (const p of room.players.values()) {
    if (p.id === exceptId) continue
    try {
      p.peer.send(data)
    }
    catch { /* ignore */ }
  }
}

// ---------------------------------------------------------------- voice/video

function shouldLink(a: Player, b: Player, linked: boolean): boolean {
  // Different floors never hear each other (even when close on the map)
  if (floorAt(a.y).id !== floorAt(b.y).id) return false
  const za = privateAreaAt(a.x, a.y)
  const zb = privateAreaAt(b.x, b.y)
  // Private rooms, arena and desk areas: only people in the same area talk
  if (za || zb) return za?.id === zb?.id
  // "Busy" and "Offline" turn proximity off (but not rooms)
  if (a.status === 'busy' || b.status === 'busy' || a.status === 'offline' || b.status === 'offline') return false
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  return d <= (linked ? LINK_OUT_RADIUS : LINK_IN_RADIUS)
}

function setLink(room: Room, a: Player, b: Player, on: boolean) {
  const key = linkKey(a.id, b.id)
  if (on === room.links.has(key)) return
  if (on) {
    room.links.add(key)
    send(a, { t: 'link', id: b.id })
    send(b, { t: 'link', id: a.id })
  }
  else {
    room.links.delete(key)
    send(a, { t: 'unlink', id: b.id })
    send(b, { t: 'unlink', id: a.id })
  }
}

function refreshLinks(room: Room, p: Player) {
  for (const other of room.players.values()) {
    if (other.id === p.id) continue
    setLink(room, p, other, shouldLink(p, other, room.links.has(linkKey(p.id, other.id))))
  }
}

function linkedPeers(room: Room, p: Player): Player[] {
  const out: Player[] = []
  for (const other of room.players.values()) {
    if (other.id !== p.id && room.links.has(linkKey(p.id, other.id))) out.push(other)
  }
  return out
}

// ---------------------------------------------------------------- desks

function loadDeskClaims(room: Room): Promise<void> {
  room.claimsLoaded ??= (async () => {
    const db = await useDb()
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT d.desk_id, d.locked, d.style, u.id, u.name, u.color
         FROM desks d JOIN users u ON u.id = d.user_id
        WHERE d.company_id = ?`,
      [room.companyId],
    )
    for (const r of rows) {
      if (!deskById(r.desk_id)) continue
      let style: unknown = null
      try {
        style = r.style ? JSON.parse(r.style) : null
      }
      catch { /* corrupted style: use the default */ }
      room.deskClaims.set(r.desk_id, { userId: r.id, name: r.name, color: r.color, locked: !!r.locked, style: normalizeDeskStyle(style) })
    }
    const [counts] = await db.query<RowDataPacket[]>(
      `SELECT n.to_user_id, COUNT(*) AS n FROM desk_notes n JOIN users u ON u.id = n.to_user_id
        WHERE n.read_at IS NULL AND u.company_id = ? GROUP BY n.to_user_id`,
      [room.companyId],
    )
    for (const r of counts) unreadNotes.set(Number(r.to_user_id), Number(r.n))
  })().catch((err) => {
    room.claimsLoaded = null
    throw err
  })
  return room.claimsLoaded
}

function deskOf(room: Room, userId: number): string | null {
  for (const [id, c] of room.deskClaims) if (c.userId === userId) return id
  return null
}

/** `p` with a position = already on the map (may remain inside a desk that got locked). */
function canEnter(room: Room, p: { userId: number, x?: number, y?: number }, x: number, y: number): boolean {
  const from = p.x !== undefined && p.y !== undefined ? { x: p.x, y: p.y } : undefined
  return canEnterTile(x, y, p.userId, id => room.deskClaims.get(id), from)
}

function relocate(room: Room, p: Player, x: number, y: number, dir: Dir = p.dir) {
  p.x = x
  p.y = y
  p.dir = dir
  broadcast(room, { t: 'move', id: p.id, x, y, dir })
  refreshLinks(room, p)
}

function desksPayload(room: Room): Record<string, DeskClaim> {
  const out: Record<string, DeskClaim> = {}
  for (const [id, c] of room.deskClaims) out[id] = { ...c, notes: unreadNotes.get(c.userId) ?? 0 }
  return out
}

function broadcastDesks(room: Room) {
  broadcast(room, { t: 'desks', desks: desksPayload(room) })
}

async function handleDesk(room: Room, p: Player, action: DeskAction, style?: unknown) {
  // All in-memory checking/mutation happens before the first await (no race between two people)
  const mineId = deskOf(room, p.userId)
  const mine = mineId ? room.deskClaims.get(mineId) : undefined
  if (action === 'lock' || action === 'unlock') {
    if (!mineId || !mine) return
    mine.locked = action === 'lock'
    // Locking only blocks new entries; whoever is already in the area stays there
    broadcastDesks(room)
    const db = await useDb()
    await db.execute('UPDATE desks SET locked = ? WHERE company_id = ? AND desk_id = ?', [mine.locked ? 1 : 0, room.companyId, mineId])
    return
  }
  if (action === 'style') {
    if (!mineId || !mine) return
    mine.style = normalizeDeskStyle(style)
    broadcastDesks(room)
    const db = await useDb()
    await db.execute('UPDATE desks SET style = ? WHERE company_id = ? AND desk_id = ?', [JSON.stringify(mine.style), room.companyId, mineId])
    return
  }
  if (action === 'release') {
    if (!mineId) return
    room.deskClaims.delete(mineId)
    broadcastDesks(room)
    const db = await useDb()
    await db.execute('DELETE FROM desks WHERE user_id = ?', [p.userId])
    return
  }
  // Only claims a free desk (never another person's) and only one per person
  const desk = deskAt(p.x, p.y)
  if (!desk || room.deskClaims.has(desk.id)) return
  // When switching desks, the decoration goes along
  const keptStyle = mine ? mine.style : defaultDeskStyle()
  if (mineId) room.deskClaims.delete(mineId)
  room.deskClaims.set(desk.id, { userId: p.userId, name: p.name, color: p.color, locked: false, style: keptStyle })
  broadcastDesks(room)
  const db = await useDb()
  await db.execute('DELETE FROM desks WHERE user_id = ?', [p.userId])
  await db.execute('INSERT INTO desks (company_id, desk_id, user_id, style) VALUES (?, ?, ?, ?)', [room.companyId, desk.id, p.userId, JSON.stringify(keptStyle)])
}

// ---------------------------------------------------------------- PvP arena

function setBlocking(room: Room, p: Player, on: boolean) {
  if (p.blocking === on) return
  p.blocking = on
  broadcast(room, { t: 'update', id: p.id, patch: { blocking: on } })
}

/** Same guild members don't hit each other, unless someone is in "free-for-all" mode. */
function canHit(a: Player, t: Player): boolean {
  if (a.ffa || t.ffa) return true
  return !a.guild || !t.guild || a.guild.id !== t.guild.id
}

/** Living (and hittable) fighters inside the ring at the given tiles. */
function fightersAt(room: Room, attacker: Player, tiles: Array<[number, number]>): Player[] {
  const out: Player[] = []
  for (const q of room.players.values()) {
    if (q.id === attacker.id || q.hp <= 0 || !inRing(q.x, q.y) || !canHit(attacker, q)) continue
    if (tiles.some(([x, y]) => q.x === x && q.y === y)) out.push(q)
  }
  return out
}

function knockout(room: Room, target: Player, by: Player) {
  setBlocking(room, target, false)
  if (room.players.has(by.id)) {
    by.kos++
    // Killing restores full health
    if (by.hp > 0) by.hp = MAX_HP
    broadcast(room, { t: 'update', id: by.id, patch: { kos: by.kos, hp: by.hp } })
  }
  broadcast(room, { t: 'ko', id: target.id, by: by.id })
  target.ringReadyAt = 0
  setTimeout(() => {
    if (!room.players.has(target.id)) return
    target.hp = MAX_HP
    broadcast(room, { t: 'update', id: target.id, patch: { hp: target.hp } })
    relocate(room, target, ARENA_RESPAWN.x, ARENA_RESPAWN.y, 'down')
  }, KO_RESPAWN_MS)
}

/** Starts (or reminds of) the wait to leave the ring while hurt. */
function startRingLeave(p: Player) {
  const now = Date.now()
  if (p.ringReadyAt > 0 && now <= p.ringReadyAt + RING_PASS_MS) {
    if (now < p.ringReadyAt) send(p, { t: 'ringWait', ms: p.ringReadyAt - now })
    return
  }
  p.ringReadyAt = now + RING_LEAVE_MS
  send(p, { t: 'ringWait', ms: RING_LEAVE_MS })
}

function handleAttack(room: Room, p: Player, move: MoveId) {
  const def = MOVES[move]
  const now = Date.now()
  if (!inRing(p.x, p.y) || p.hp <= 0 || (p.cooldowns[move] ?? 0) > now) return
  // small latency tolerance
  p.cooldowns[move] = now + def.cd - 60
  setBlocking(room, p, false)

  const [dx, dy] = DELTA[p.dir]
  let targets: Player[] = []
  let dist = 0
  if (move === 'punch' || move === 'kick') {
    targets = fightersAt(room, p, [[p.x + dx, p.y + dy], [p.x, p.y]])
  }
  else if (move === 'spin') {
    const tiles: Array<[number, number]> = []
    for (let oy = -def.range; oy <= def.range; oy++) for (let ox = -def.range; ox <= def.range; ox++) tiles.push([p.x + ox, p.y + oy])
    targets = fightersAt(room, p, tiles)
  }
  else {
    // projectile: travels in a straight line until it hits someone, a wall, or leaves the ring
    for (let i = 1; i <= def.range; i++) {
      const x = p.x + dx * i
      const y = p.y + dy * i
      if (!isWalkable(x, y) || !inRing(x, y)) break
      dist = i
      const hit = fightersAt(room, p, [[x, y]])
      if (hit.length) {
        targets = [hit[0]!]
        break
      }
    }
  }

  const hits: FxHit[] = targets.map(t => ({
    id: t.id,
    dmg: Math.max(1, Math.round(def.dmg * (t.blocking ? BLOCK_FACTOR : 1))),
    blocked: t.blocking,
  }))
  broadcast(room, { t: 'fx', fx: { kind: move, from: p.id, x: p.x, y: p.y, dir: p.dir, dist, hits } })

  const delay = move === 'energy' ? dist * (def.speed ?? 60) : 90
  setTimeout(() => {
    hits.forEach((hit, i) => {
      const t = targets[i]!
      if (!room.players.has(t.id) || t.hp <= 0 || !inRing(t.x, t.y)) return
      t.hp = Math.max(0, t.hp - hit.dmg)
      broadcast(room, { t: 'update', id: t.id, patch: { hp: t.hp } })
      if (t.hp === 0) return knockout(room, t, p)
      if (def.knockback) {
        const nx = t.x + dx * def.knockback
        const ny = t.y + dy * def.knockback
        if (inRing(nx, ny) && canEnter(room, t, nx, ny)) relocate(room, t, nx, ny)
      }
    })
  }, delay)
}

// ---------------------------------------------------------------- paintball

/** Who is on the tile and can take paint: on the field, still in the game and hittable (guild/"free-for-all"). */
function paintableAt(room: Room, shooter: Player, x: number, y: number): Player | null {
  for (const q of room.players.values()) {
    if (q.id !== shooter.id && !q.splat && q.x === x && q.y === y && inPaintballField(x, y) && canHit(shooter, q)) return q
  }
  return null
}

function splatPlayer(room: Room, target: Player, by: Player) {
  target.splat = by.color
  broadcast(room, { t: 'update', id: target.id, patch: { splat: target.splat } })
  if (room.players.has(by.id)) {
    by.pbHits++
    broadcast(room, { t: 'update', id: by.id, patch: { pbHits: by.pbHits } })
  }
  broadcast(room, { t: 'splat', id: target.id, by: by.id })
  setTimeout(() => {
    if (!room.players.has(target.id)) return
    target.splat = null
    broadcast(room, { t: 'update', id: target.id, patch: { splat: null } })
    relocate(room, target, PAINTBALL_RESPAWN.x, PAINTBALL_RESPAWN.y, 'down')
  }, SPLAT_OUT_MS)
}

function handleShoot(room: Room, p: Player) {
  const now = Date.now()
  if (!inPaintballField(p.x, p.y) || p.splat || p.shotReadyAt > now) return
  // small latency tolerance
  p.shotReadyAt = now + SHOT_CD_MS - 60
  const [dx, dy] = DELTA[p.dir]
  let dist = 0
  let wall = false
  let target: Player | null = null
  // the pellet travels in a straight line until it tags someone, hits a barricade/net, or runs out of range
  for (let i = 1; i <= SHOT_RANGE; i++) {
    const x = p.x + dx * i
    const y = p.y + dy * i
    if (!isWalkable(x, y) || !inPaintballField(x, y)) {
      wall = true
      break
    }
    dist = i
    target = paintableAt(room, p, x, y)
    if (target) break
  }
  broadcast(room, { t: 'shot', shot: { from: p.id, x: p.x, y: p.y, dir: p.dir, dist, hit: target?.id ?? null, wall, color: p.color } })
  if (!target) return
  const t = target
  setTimeout(() => {
    if (room.players.has(t.id) && !t.splat && inPaintballField(t.x, t.y)) splatPlayer(room, t, p)
  }, dist * SHOT_SPEED_MS)
}

// ---------------------------------------------------------------- guilds

async function loadGuildOf(userId: number): Promise<GuildBadge | null> {
  const db = await useDb()
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT g.id, g.name, g.tag, g.color FROM guild_members gm JOIN guilds g ON g.id = gm.guild_id WHERE gm.user_id = ?',
    [userId],
  )
  const r = rows[0]
  return r ? { id: r.id, name: r.name, tag: r.tag, color: r.color } : null
}

// ---------------------------------------------------------------- connection

/** `user` already comes validated from the database (active, with a company). */
export async function rtOpen(peer: Peer, user: User) {
  // One connection per user: drops old tabs
  for (const old of [...allPlayers()]) {
    if (old.userId === user.id) {
      send(old, { t: 'kicked', key: 'rt.kicked.otherTab' })
      rtClose(old.peer)
      try {
        old.peer.close()
      }
      catch { /* ignore */ }
    }
  }

  const room = roomFor(user.companyId)
  opening.add(peer.id)
  let pos = randomSpawn()
  let guild: GuildBadge | null = null
  try {
    const db = await useDb()
    const [rows] = await db.query<RowDataPacket[]>('SELECT last_x, last_y FROM users WHERE id = ?', [user.id])
    const r = rows[0]
    await loadDeskClaims(room)
    if (r && r.last_x !== null && canEnter(room, { userId: user.id }, r.last_x, r.last_y)) pos = { x: r.last_x, y: r.last_y }
    // Whoever has a desk starts the day sitting at it
    const desk = deskById(deskOf(room, user.id) ?? '')
    if (desk) pos = { x: desk.x, y: desk.y }
    guild = await loadGuildOf(user.id)
  }
  catch (err) {
    console.error('[rt] error loading player data', err)
  }

  // The socket closed while we were loading
  if (!opening.delete(peer.id)) return

  const player: Player = {
    id: peer.id,
    userId: user.id,
    companyId: user.companyId,
    name: user.name,
    color: user.color,
    hair: user.hair ?? 0,
    skin: user.skin ?? 0,
    hairStyle: user.hairStyle ?? 0,
    outfit: user.outfit ?? 0,
    accessory: user.accessory ?? 0,
    pet: user.pet ?? 0,
    petStyle: user.petStyle ?? 0,
    x: pos.x,
    y: pos.y,
    dir: 'down',
    status: 'available',
    mic: false,
    cam: false,
    screen: false,
    hp: MAX_HP,
    kos: 0,
    blocking: false,
    ffa: false,
    guild,
    pbHits: 0,
    splat: null,
    scooter: false,
    peer,
    lastChatAt: 0,
    lastCallAt: 0,
    cooldowns: {},
    ringReadyAt: 0,
    shotReadyAt: 0,
    lastSeenAt: Date.now(),
  }
  room.players.set(peer.id, player)
  startStaleSweep()
  peerRoom.set(peer.id, room)

  send(player, {
    t: 'init',
    selfId: player.id,
    players: [...room.players.values()].map(toPublic),
    desks: desksPayload(room),
    build: useRuntimeConfig().app.buildId,
    rtc: livekitAccess(player.id, player.name, room.companyId),
  })
  broadcast(room, { t: 'join', player: toPublic(player) }, player.id)
  refreshLinks(room, player)
}

export function rtClose(peer: Peer) {
  opening.delete(peer.id)
  const room = peerRoom.get(peer.id)
  const p = room?.players.get(peer.id)
  peerRoom.delete(peer.id)
  if (!room || !p) return
  for (const other of linkedPeers(room, p)) setLink(room, p, other, false)
  room.players.delete(peer.id)
  broadcast(room, { t: 'leave', id: p.id })

  useDb()
    .then(db => db.execute(`UPDATE users SET last_x = ?, last_y = ?, last_seen_at = ${db.now} WHERE id = ?`, [p.x, p.y, p.userId]))
    .catch(err => console.error('[rt] error saving position', err))
}

export async function rtMessage(peer: Peer, raw: string) {
  const room = peerRoom.get(peer.id)
  const p = room?.players.get(peer.id)
  if (!room || !p) return
  p.lastSeenAt = Date.now()
  let msg: ClientMessage
  try {
    msg = JSON.parse(raw)
  }
  catch {
    return
  }

  switch (msg.t) {
    case 'ping':
      send(p, { t: 'pong' })
      break

    case 'move': {
      const { x, y, dir } = msg
      if (!DIRS.includes(dir)) return
      // Blocked tile, teleport (more than a few tiles per message), knocked out or painted: sends back the real position
      if (!canEnter(room, p, x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) > 3 || p.hp <= 0 || p.splat) {
        send(p, { t: 'move', id: p.id, x: p.x, y: p.y, dir: p.dir })
        return
      }
      // Hurt players can only leave the ring after waiting
      if (ringExitNeedsWait(p, x, y, p.ringReadyAt)) {
        send(p, { t: 'move', id: p.id, x: p.x, y: p.y, dir: p.dir })
        startRingLeave(p)
        return
      }
      // Stairs: take you straight to the other floor
      const stairs = stairsDestination(x, y)
      if (stairs) {
        if (p.blocking) setBlocking(room, p, false)
        relocate(room, p, stairs.x, stairs.y, dir)
        break
      }
      p.x = x
      p.y = y
      p.dir = dir
      p.scooter = !!msg.scooter && canRideScooter(x, y)
      broadcast(room, { t: 'move', id: p.id, x, y, dir, scooter: p.scooter }, p.id)
      if (p.blocking) setBlocking(room, p, false)
      // Left the ring: recovers health
      if (!inRing(x, y) && p.hp < MAX_HP) {
        p.hp = MAX_HP
        broadcast(room, { t: 'update', id: p.id, patch: { hp: p.hp } })
      }
      refreshLinks(room, p)
      break
    }

    case 'ringLeave': {
      if (inRing(p.x, p.y) && p.hp > 0 && p.hp < MAX_HP) startRingLeave(p)
      break
    }

    case 'status': {
      if (!STATUSES.includes(msg.status)) return
      p.status = msg.status
      broadcast(room, { t: 'update', id: p.id, patch: { status: p.status } })
      refreshLinks(room, p)
      break
    }

    case 'media': {
      p.mic = !!msg.mic
      p.cam = !!msg.cam
      p.screen = !!msg.screen
      broadcast(room, { t: 'update', id: p.id, patch: { mic: p.mic, cam: p.cam, screen: p.screen } }, p.id)
      break
    }

    case 'emote': {
      if (!EMOTES.includes(msg.emote)) return
      broadcast(room, { t: 'emote', id: p.id, emote: msg.emote })
      break
    }

    case 'chat': {
      const text = String(msg.text ?? '').trim().slice(0, 1000)
      const now = Date.now()
      if (!text || now - p.lastChatAt < 300) return
      p.lastChatAt = now
      const base = { userId: p.userId, name: p.name, color: p.color, text, at: now }

      if (msg.scope === 'nearby') {
        const message: ChatMessage = { id: `n${now}${p.id}`, scope: 'nearby', ...base }
        for (const target of [p, ...linkedPeers(room, p)]) send(target, { t: 'chat', message })
        return
      }
      if (msg.scope === 'dm') {
        const to = Number(msg.to)
        if (!Number.isInteger(to) || to === p.userId) return
        let id = `d${now}${p.id}`
        let toName = ''
        try {
          const db = await useDb()
          const [[target]] = await db.query<RowDataPacket[]>('SELECT id, name FROM users WHERE id = ? AND company_id = ? AND blocked = 0', [to, room.companyId]) as any
          if (!target) return
          toName = target.name
          const [res] = await db.execute<ResultSetHeader>(
            'INSERT INTO messages (user_id, company_id, to_user_id, text) VALUES (?, ?, ?, ?)',
            [p.userId, room.companyId, to, text],
          )
          id = `d${res.insertId}`
        }
        catch (err) {
          console.error('[rt] error saving private message', err)
          send(p, { t: 'toast', key: 'rt.toast.dmFailed' })
          return
        }
        const message: ChatMessage = { id, scope: 'dm', to, toName, ...base }
        for (const target of room.players.values()) {
          if (target.userId === p.userId || target.userId === to) send(target, { t: 'chat', message })
        }
        return
      }
      if (msg.scope === 'guild' && !p.guild) return
      const guildId = msg.scope === 'guild' ? p.guild!.id : null
      let id = `t${now}${p.id}`
      try {
        const db = await useDb()
        const [res] = await db.execute<ResultSetHeader>(
          'INSERT INTO messages (user_id, company_id, guild_id, text) VALUES (?, ?, ?, ?)',
          [p.userId, room.companyId, guildId, text],
        )
        id = `${guildId ? 'G' : 'g'}${res.insertId}`
      }
      catch (err) {
        console.error('[rt] error saving message', err)
      }
      const message: ChatMessage = { id, scope: guildId ? 'guild' : 'global', ...base }
      for (const target of room.players.values()) {
        if (!guildId || target.guild?.id === guildId) send(target, { t: 'chat', message })
      }
      break
    }

    case 'desk': {
      if (!['claim', 'release', 'lock', 'unlock', 'style'].includes(msg.action)) return
      await handleDesk(room, p, msg.action, msg.style).catch(err => console.error('[rt] error saving desk', err))
      break
    }

    case 'deskNote': {
      const text = String(msg.text ?? '').trim().slice(0, 500)
      const desk = deskById(String(msg.deskId))
      const claim = desk ? room.deskClaims.get(desk.id) : undefined
      const now = Date.now()
      if (!text || !desk || !claim || claim.userId === p.userId || now - p.lastChatAt < 1000) return
      if (!nearDesk(p.x, p.y, desk)) return
      p.lastChatAt = now
      try {
        const db = await useDb()
        await db.execute('INSERT INTO desk_notes (to_user_id, from_user_id, text) VALUES (?, ?, ?)', [claim.userId, p.userId, text])
      }
      catch (err) {
        console.error('[rt] error saving note', err)
        send(p, { t: 'toast', key: 'rt.toast.noteFailed' })
        return
      }
      unreadNotes.set(claim.userId, (unreadNotes.get(claim.userId) ?? 0) + 1)
      broadcastDesks(room)
      send(p, { t: 'toast', key: 'rt.toast.noteLeft', params: { name: claim.name } })
      for (const q of room.players.values()) {
        if (q.userId === claim.userId) send(q, { t: 'toast', kind: 'note', key: 'rt.toast.noteReceived', params: { name: p.name } })
      }
      break
    }

    case 'call': {
      const now = Date.now()
      if (now - p.lastCallAt < 3000) return
      const target = room.players.get(String(msg.to))
      if (!target || target.id === p.id) return
      if (floorAt(target.y).id !== floorAt(p.y).id) {
        send(p, { t: 'toast', key: 'rt.toast.callOtherFloor', params: { name: target.name } })
        return
      }
      p.lastCallAt = now
      send(target, { t: 'toast', kind: 'call', key: 'rt.toast.calledYou', params: { name: p.name } })
      send(p, { t: 'toast', key: 'rt.toast.calling', params: { name: target.name } })
      break
    }

    case 'attack': {
      if (MOVE_IDS.includes(msg.move)) handleAttack(room, p, msg.move)
      break
    }

    case 'shoot': {
      handleShoot(room, p)
      break
    }

    case 'block': {
      if (inRing(p.x, p.y) && p.hp > 0) setBlocking(room, p, !!msg.on)
      break
    }

    case 'ffa': {
      p.ffa = !!msg.on
      broadcast(room, { t: 'update', id: p.id, patch: { ffa: p.ffa } })
      break
    }
  }
}

// ---------------------------------------------------------------- dead connections

/**
 * Socket that dropped without "close" (Wi-Fi changed, laptop slept): the player would stay a
 * "ghost" in the room, holding voice links. With no ping for this long, they are removed.
 * Deliberately generous: a background tab sends its ping late.
 */
const STALE_MS = 3 * 60_000
let staleSweep: ReturnType<typeof setInterval> | null = null

function startStaleSweep() {
  staleSweep ??= setInterval(() => {
    const now = Date.now()
    for (const p of [...allPlayers()]) {
      if (now - p.lastSeenAt < STALE_MS) continue
      rtClose(p.peer)
      try {
        p.peer.close()
      }
      catch { /* ignore */ }
    }
  }, 30_000)
}

// ---------------------------------------------------------------- API for the HTTP routes

/** Reflects name/look live (edited profile). */
export function rtUpdateProfile(userId: number, patch: Pick<PlayerState, 'name' | 'color' | 'hair' | 'skin' | 'hairStyle' | 'outfit' | 'accessory' | 'pet' | 'petStyle'>) {
  for (const room of rooms.values()) {
    for (const p of room.players.values()) {
      if (p.userId !== userId) continue
      Object.assign(p, patch)
      broadcast(room, { t: 'update', id: p.id, patch })
    }
    const desk = deskOf(room, userId)
    if (desk) {
      room.deskClaims.set(desk, { ...room.deskClaims.get(desk)!, name: patch.name, color: patch.color })
      broadcastDesks(room)
    }
  }
}

/** Updates the unread notes count (after reading/deleting through the API). */
export function rtSetUnreadNotes(userId: number, count: number) {
  unreadNotes.set(userId, count)
  for (const room of rooms.values()) if (deskOf(room, userId)) broadcastDesks(room)
}

/** Sends to everyone connected in the company (e.g. notice board). */
export function rtBroadcast(companyId: number, msg: ServerMessage) {
  const room = rooms.get(companyId)
  if (room) broadcast(room, msg)
}

/** Sends to the online members of a guild. */
export function rtGuildBroadcast(guildId: number, msg: ServerMessage, exceptUserId?: number) {
  for (const p of allPlayers()) if (p.guild?.id === guildId && p.userId !== exceptUserId) send(p, msg)
}

/** Updates someone's guild live (joined, left, guild edited or disbanded). */
export function rtSetGuild(userId: number, guild: GuildBadge | null) {
  for (const room of rooms.values()) {
    for (const p of room.players.values()) {
      if (p.userId !== userId) continue
      p.guild = guild
      broadcast(room, { t: 'update', id: p.id, patch: { guild } })
    }
  }
}

/** Current position of a connected user (to validate in-person actions). */
export function rtPositionOf(userId: number): { x: number, y: number } | null {
  for (const p of allPlayers()) if (p.userId === userId) return { x: p.x, y: p.y }
  return null
}

/** Drops a user's connections (blocked, removed, changed company…). */
export function rtKickUser(userId: number, key: MessageKey) {
  for (const p of [...allPlayers()]) {
    if (p.userId !== userId) continue
    send(p, { t: 'kicked', key })
    rtClose(p.peer)
    try {
      p.peer.close()
    }
    catch { /* ignore */ }
  }
  // the desk (if there was one) is reloaded from the database on the next connection
  for (const room of rooms.values()) {
    const desk = deskOf(room, userId)
    if (desk) {
      room.deskClaims.delete(desk)
      broadcastDesks(room)
    }
  }
}

/** How many are online per company (admin panel). */
export function rtOnlineCounts(): Record<number, number> {
  const out: Record<number, number> = {}
  for (const [id, room] of rooms) out[id] = room.players.size
  return out
}

/** Online userIds (admin panel). */
export function rtOnlineUserIds(): Set<number> {
  return new Set([...allPlayers()].map(p => p.userId))
}

/** Sends a message to a user, wherever they are connected. */
export function rtNotifyUser(userId: number, msg: ServerMessage) {
  for (const p of allPlayers()) if (p.userId === userId) send(p, msg)
}
