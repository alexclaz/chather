/**
 * Office map (shared between client and server).
 *
 * Legend:
 *   #  wall           .  wood floor      ,  carpet       _  kitchen floor
 *   ~  rug            =  door            c  chair (walkable)
 *   :  gym floor      ^  ring (canvas)
 *   D  work desk      T  table           P  plant        S  sofa
 *   K  counter        B  bookshelf       V  TV / screen
 *   ;  paintball grass   X  barricade    N  net   A  marker cabinet
 *   H  stairs (lead to the other floor)        (space) gap between floors
 */
import type { MessageKey } from '../i18n'

export const OFFICE_MAP: readonly string[] = [
  '################################################',
  '#P,,VVVVV,,P#P,,VVVVV,,P#,BBBBBBB,#P,,VVVVV,,,P#',
  '#,,c,c,c,c,,#,,c,c,c,c,,#,,,,,,,,,#,,c,c,c,c,,,#',
  '#,,TTTTTTT,,#,,TTTTTTT,,#,,DDDD,,,#,,TTTTTTT,,,#',
  '#,cTTTTTTTc,#,cTTTTTTTc,#,,,cc,,,,#,cTTTTTTTc,,#',
  '#,,TTTTTTT,,#,,TTTTTTT,,#,,,,,,,,,#,,TTTTTTT,,,#',
  '#,,c,c,c,c,,#,,c,c,c,c,,#,,,,,,,,,#,,c,c,c,c,,,#',
  '#,,,,,,,,,,,#,,,,,,,,,,,#,SS,,,SS,#,,,,,,,,,,,,#',
  '#P,,,,,,,,,P#P,,,,,,,,,P#P,,,,,,,P#P,,,,,,,,,,P#',
  '######=###########=##########=#########====#####',
  '#.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.#',
  '#.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~.#',
  '#P,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,P#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,DDDP,DDDP,DDDP,DDDP,,,,,DDDP,DDDP,DDDP,DDDP,#',
  '#,,,c,,,,c,,,,c,,,,c,,,,,,,,c,,,,c,,,,c,,,,c,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,BBBBBB,,,,,,,,,,BBBBBB,,,,,,,,,,BBBBBB,,,#',
  '##==##############==##############==############',
  '#P,,VVVVVVVVV,,P#P..SSSSSSSSS..P#___KKKKKKKKKK_#',
  '#,,,,,,,,,,,,,,,#...............#______________#',
  '#,,,,,,,,,,,,,,,#...~~~~~~~~~..S#______________#',
  '#,,ccccc,ccccc,,#...~~~TTT~~~..S#__cTTc__cTTc__#',
  '#,,,,,,,,,,,,,,,#...~~~TTT~~~..S#__cTTc__cTTc__#',
  '#,,ccccc,ccccc,,#...~~~~~~~~~..S#______________#',
  '#,,,,,,,,,,,,,,,#...~~~~~~~~~..S#______________#',
  '#,,ccccc,ccccc,,#...............#__cTTc__cTTc__#',
  '#,,,,,,,,,,,,,,,#..cTTc...cTTc..#__cTTc__cTTc__#',
  '#,,,,,,,,,,,,,,,#..cTTc...cTTc..#______________#',
  '#,,,,,,,,,,,,,,,#...............#______________#',
  '#P,,,,,,,,,,,,,P#P.............P#P____________P#',
  '####################==#######==#######==########',
  '#P::::::::::::::::::::::::P#,,,,,,AA,,,,,,,AA,,#',
  '#::::::::::::::::::::::::::#,,,,,,,,,,,,,,,,,,,#',
  '#::::::::::::::::::::::::::#,,,,NNNNNNN,,NNNNNN#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;;;;;;;;;;;;;;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;;XX;;;;;;XX;;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;;;;;;XX;;;;;;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;X;;;;;;;;;;X;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;X;;XX;;XX;;X;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;;;;;;;;;;;;;;#',
  '#::::^^^^^^^^^^^^^^^^^^::::#,,,,N;;;X;;;;;;X;;;#',
  '#::::::::::::::::::::::::::=,,,,,;;;X;;XX;;X;;;#',
  '#::::::::::::::::::::::::::=,,,,,;;;X;;XX;;X;;;#',
  '#::cccccc::::::::::cccccc::#,,,,N;;;X;;;;;;X;;;#',
  '#::cccccc::::::::::cccccc::#,,,,N;;;;;;;;;;;;;;#',
  '#::::::::::::::::::::::::::#,,,,N;X;;XX;;XX;;X;#',
  '#::cccccc::::::::::cccccc::#,,,,N;X;;;;;;;;;;X;#',
  '#::cccccc::::::::::cccccc::#,,,,N;;;;;;XX;;;;;;#',
  '#::::::::::::::::::::::::::#,,,,N;;XX;;;;;;XX;;#',
  '#P::::::::::::::::::::::::P#P,,,N;;;;;;;;;;;;;;#',
  '################################################',
]

export const MAP_W = OFFICE_MAP[0]!.length
export const MAP_H = OFFICE_MAP.length

const BLOCKING = new Set(['#', 'D', 'T', 'P', 'S', 'K', 'B', 'V', 'X', 'N', 'A', ' '])

export interface Zone {
  id: string
  /** Displayed name: the component translates it with `t(labelKey)`. */
  labelKey: MessageKey
  /** Private room: everyone inside talks to each other, isolated from those outside. */
  private: boolean
  x1: number
  y1: number
  x2: number
  y2: number
  /** Name at the top corner (rooms with the door on the top wall); default: bottom corner. */
  labelTop?: boolean
}

export const ZONES: readonly Zone[] = [
  { id: 'sala-1', labelKey: 'office.zone.meeting1' as MessageKey, private: true, x1: 1, y1: 1, x2: 11, y2: 8 },
  { id: 'sala-2', labelKey: 'office.zone.meeting2' as MessageKey, private: true, x1: 13, y1: 1, x2: 23, y2: 8 },
  { id: 'diretoria', labelKey: 'office.zone.board' as MessageKey, private: true, x1: 25, y1: 1, x2: 33, y2: 8 },
  { id: 'open-space', labelKey: 'office.zone.openSpace' as MessageKey, private: false, x1: 1, y1: 12, x2: 46, y2: 37 },
  { id: 'auditorio', labelKey: 'office.zone.auditorium' as MessageKey, private: true, x1: 1, y1: 39, x2: 15, y2: 50, labelTop: true },
  { id: 'lounge', labelKey: 'office.zone.lounge' as MessageKey, private: false, x1: 17, y1: 39, x2: 31, y2: 50, labelTop: true },
  { id: 'sala-3', labelKey: 'office.zone.meeting3' as MessageKey, private: true, x1: 35, y1: 1, x2: 46, y2: 8 },
  { id: 'cafe', labelKey: 'office.zone.cafe' as MessageKey, private: false, x1: 33, y1: 39, x2: 46, y2: 50, labelTop: true },
  { id: 'arena', labelKey: 'office.zone.arena' as MessageKey, private: true, x1: 1, y1: 52, x2: 26, y2: 70, labelTop: true },
  { id: 'paintball', labelKey: 'office.zone.paintball' as MessageKey, private: true, x1: 28, y1: 52, x2: 46, y2: 70, labelTop: true },
]

/**
 * Floors: row ranges of the same map, separated by a gap. You only go from one
 * to the other via the stairs; camera and voice stay on each person's floor.
 */
export interface Floor {
  id: number
  labelKey: MessageKey
  y1: number
  y2: number
  /** Where whoever goes up/down the stairs arrives (next to them). */
  arrival: { x: number, y: number }
}

export const FLOORS: readonly Floor[] = [
  { id: 1, labelKey: 'office.floor.ground' as MessageKey, y1: 0, y2: 71, arrival: { x: 3, y: 10 } },
]

export function floorAt(y: number): Floor {
  return FLOORS.find(f => y >= f.y1 && y <= f.y2) ?? FLOORS[0]!
}

/** Stepped on the stairs (H): where they end up on the other floor. */
export function stairsDestination(x: number, y: number): { x: number, y: number } | null {
  if (mapTileAt(x, y) !== 'H') return null
  const here = floorAt(y)
  return FLOORS.find(f => f.id !== here.id)!.arrival
}

/** Connect audio/video when within this distance (in tiles)… */
export const LINK_IN_RADIUS = 4
/** …and only disconnect beyond this one (hysteresis avoids flapping at the edge). */
export const LINK_OUT_RADIUS = 5.5

export function mapTileAt(x: number, y: number): string {
  return OFFICE_MAP[y]?.[x] ?? '#'
}

export function isWalkable(x: number, y: number): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false
  return !BLOCKING.has(mapTileAt(x, y))
}

export function zoneAt(x: number, y: number): Zone | null {
  if (mapTileAt(x, y) === '=') return null
  return ZONES.find(z => x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2) ?? null
}

export function privateZoneAt(x: number, y: number): Zone | null {
  const z = zoneAt(x, y)
  return z?.private ? z : null
}

const SPAWN_AREA = { x1: 18, y1: 10, x2: 30, y2: 11 }

export function randomSpawn(): { x: number, y: number } {
  for (let i = 0; i < 100; i++) {
    const x = SPAWN_AREA.x1 + Math.floor(Math.random() * (SPAWN_AREA.x2 - SPAWN_AREA.x1 + 1))
    const y = SPAWN_AREA.y1 + Math.floor(Math.random() * (SPAWN_AREA.y2 - SPAWN_AREA.y1 + 1))
    if (isWalkable(x, y)) return { x, y }
  }
  return { x: SPAWN_AREA.x1, y: SPAWN_AREA.y1 }
}

export interface Desk {
  id: string
  /** Chair position (where the person sits). */
  x: number
  y: number
  /** Row of the desk's 3 tiles (above the chair, or below in face-to-face islands). */
  deskY: number
}

/** Individual open-space desks: chair with the desk right above or right below. */
function computeDesks(): Desk[] {
  const desks: Desk[] = []
  for (let y = 1; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (mapTileAt(x, y) !== 'c' || zoneAt(x, y)?.id !== 'open-space') continue
      if (mapTileAt(x, y - 1) === 'D') desks.push({ id: `mesa-${x}-${y}`, x, y, deskY: y - 1 })
      else if (mapTileAt(x, y + 1) === 'D') desks.push({ id: `mesa-${x}-${y}`, x, y, deskY: y + 1 })
    }
  }
  return desks
}

export const DESKS: readonly Desk[] = computeDesks()

export function deskAt(x: number, y: number): Desk | null {
  return DESKS.find(d => d.x === x && d.y === y) ?? null
}

export function deskById(id: string): Desk | null {
  return DESKS.find(d => d.id === id) ?? null
}

/** Private area of the desk: the 3-tile strip in front of it (chair + sides). */
export function deskZoneAt(x: number, y: number): Desk | null {
  return DESKS.find(d => y === d.y && x >= d.x - 1 && x <= d.x + 1) ?? null
}

/**
 * Can the tile be entered? Walls/furniture block; a locked desk only lets the owner in.
 * Locking does not kick anyone out: whoever is already in the desk area (`from`) keeps walking through it.
 */
export function canEnterTile(
  x: number,
  y: number,
  userId: number,
  claimOf: (deskId: string) => { userId: number, locked: boolean } | undefined,
  from?: { x: number, y: number },
): boolean {
  if (!isWalkable(x, y)) return false
  const desk = deskZoneAt(x, y)
  if (!desk) return true
  const claim = claimOf(desk.id)
  if (!claim || !claim.locked || claim.userId === userId) return true
  return !!from && deskZoneAt(from.x, from.y)?.id === desk.id
}

/**
 * Private audio area at a tile: a desk's area or a private room.
 * Whoever is in the same area talks to each other, isolated from those outside.
 */
export function privateAreaAt(x: number, y: number): Zone | null {
  const desk = deskZoneAt(x, y)
  if (desk) {
    return {
      id: `desk:${desk.id}`,
      labelKey: 'office.zone.desk' as MessageKey,
      private: true,
      x1: desk.x - 1,
      x2: desk.x + 1,
      y1: Math.min(desk.y, desk.deskY),
      y2: Math.max(desk.y, desk.deskY),
    }
  }
  return privateZoneAt(x, y)
}

/** Near the desk (within 1 tile of the area + desk): you can leave a note even if it is locked. */
export function nearDesk(x: number, y: number, d: Desk): boolean {
  const y1 = Math.min(d.y, d.deskY)
  const y2 = Math.max(d.y, d.deskY)
  return x >= d.x - 2 && x <= d.x + 2 && y >= y1 - 1 && y <= y2 + 1
}

/** Notice board hung on the hallway wall, between Room 2 and the Boardroom. */
export const NOTICE_BOARD = {
  x1: 22,
  y1: 9,
  x2: 25,
  y2: 9,
}

/** Guild board hung on the arena wall (inside). */
export const GUILD_BOARD = {
  x1: 22,
  y1: 51,
  x2: 25,
  y2: 51,
}

export function nearGuildBoard(x: number, y: number): boolean {
  const b = GUILD_BOARD
  return x >= b.x1 - 1 && x <= b.x2 + 1 && y >= b.y2 + 1 && y <= b.y2 + 2
}

export function isGuildBoardTile(x: number, y: number): boolean {
  const b = GUILD_BOARD
  return x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2
}

export const NOTE_COLORS = ['#f8e070', '#f8a8c8', '#a8e0f8', '#b8f0a8', '#f8c890'] as const

/** Close enough to the board to read/write: in the hallway, in front of it. */
export function nearNoticeBoard(x: number, y: number): boolean {
  const b = NOTICE_BOARD
  return x >= b.x1 - 1 && x <= b.x2 + 1 && y >= b.y2 + 1 && y <= b.y2 + 2
}

export function isNoticeBoardTile(x: number, y: number): boolean {
  const b = NOTICE_BOARD
  return x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2
}

/** Proximity audio volume (1 = close, drops to ~0.15 at the edge of the radius). */
export function proximityVolume(distance: number): number {
  const v = 1 - ((distance - 1.5) / (LINK_OUT_RADIUS - 1.5)) * 0.85
  return Math.min(1, Math.max(0.15, v))
}

/** Pathfinding (BFS) for click-to-walk. Returns the steps, excluding the origin. */
export function findPath(
  fx: number,
  fy: number,
  tx: number,
  ty: number,
  canWalk: (x: number, y: number) => boolean = isWalkable,
): Array<{ x: number, y: number }> {
  if (!canWalk(tx, ty)) return []
  const key = (x: number, y: number) => y * MAP_W + x
  const prev = new Map<number, number>()
  const start = key(fx, fy)
  const goal = key(tx, ty)
  prev.set(start, -1)
  const queue = [start]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === goal) break
    const cx = cur % MAP_W
    const cy = Math.floor(cur / MAP_W)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx
      const ny = cy + dy
      const k = key(nx, ny)
      if (!prev.has(k) && canWalk(nx, ny)) {
        prev.set(k, cur)
        queue.push(k)
      }
    }
  }
  if (!prev.has(goal)) return []
  const path: Array<{ x: number, y: number }> = []
  for (let k = goal; k !== start; k = prev.get(k)!) path.unshift({ x: k % MAP_W, y: Math.floor(k / MAP_W) })
  return path
}
