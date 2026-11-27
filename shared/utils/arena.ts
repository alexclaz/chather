/** PvP arena: the ring is where fighting counts (the audience around it is safe). */
export const RING = {
  x1: 5,
  y1: 55,
  x2: 22,
  y2: 61,
}

/** Where a knocked-out player respawns (at the edge of the ring, near the door). */
export const ARENA_RESPAWN = {
  x: 20,
  y: 53,
}

export const MAX_HP = 100
export const KO_RESPAWN_MS = 2500
/** Defending reduces damage to this fraction. */
export const BLOCK_FACTOR = 0.25

import type { MessageKey } from '../i18n'

export type MoveId = 'punch' | 'kick' | 'energy' | 'spin'

export interface MoveDef {
  /** Displayed name: the component translates it with `t(labelKey)`. */
  labelKey: MessageKey
  key: string
  /** Cooldown in ms. */
  cd: number
  dmg: number
  /** Range in tiles (energy) or radius (spin). */
  range: number
  /** ms per tile of the projectile. */
  speed?: number
  knockback?: number
}

export const MOVES: Record<MoveId, MoveDef> = {
  punch: { labelKey: 'arena.move.punch' as MessageKey, key: 'J', cd: 350, dmg: 8, range: 1 },
  kick: { labelKey: 'arena.move.kick' as MessageKey, key: 'K', cd: 900, dmg: 14, range: 1, knockback: 1 },
  energy: { labelKey: 'arena.move.energy' as MessageKey, key: 'L', cd: 2500, dmg: 18, range: 8, speed: 60 },
  spin: { labelKey: 'arena.move.spin' as MessageKey, key: 'U', cd: 3000, dmg: 10, range: 1 },
}

export const MOVE_IDS = Object.keys(MOVES) as MoveId[]

export function inRing(x: number, y: number): boolean {
  return x >= RING.x1 && x <= RING.x2 && y >= RING.y1 && y <= RING.y2
}

/** When hurt, leaving the ring requires waiting this long standing still at the edge. */
export const RING_LEAVE_MS = 3000
/** After the wait, how long the person has to leave the ring. */
export const RING_PASS_MS = 15_000

/** Leaving the ring while hurt (but not knocked out) requires waiting RING_LEAVE_MS (`readyAt`: when the wait ends; 0 = not started). */
export function ringExitNeedsWait(p: { x: number, y: number, hp: number }, x: number, y: number, readyAt: number): boolean {
  if (!inRing(p.x, p.y) || inRing(x, y) || p.hp <= 0 || p.hp >= MAX_HP) return false
  const now = Date.now()
  return !(readyAt > 0 && now >= readyAt && now <= readyAt + RING_PASS_MS)
}

export interface FxHit {
  id: string
  dmg: number
  blocked: boolean
}

/** Visual effect of a hit (the server has already computed who was struck). */
export interface Fx {
  kind: MoveId
  from: string
  x: number
  y: number
  dir: Dir
  /** Tiles traveled by the projectile. */
  dist: number
  hits: FxHit[]
}
