/** Paintball: the field (grass inside the fence) is where shots count; the locker room around it (above and to the left) is safe. */
export const PAINTBALL_FIELD = {
  x1: 33,
  y1: 55,
  x2: 46,
  y2: 70,
}

/** Where a player who got hit respawns (in the locker room, near the door). */
export const PAINTBALL_RESPAWN = {
  x: 42,
  y: 53,
}

/** Shot range in tiles. */
export const SHOT_RANGE = 9
/** ms per tile of the paintball. */
export const SHOT_SPEED_MS = 45
/** Cooldown between shots (holding the key fires continuously). */
export const SHOT_CD_MS = 450
/** How long a player who got hit stays still before returning to the locker room. */
export const SPLAT_OUT_MS = 3000

export function inPaintballField(x: number, y: number): boolean {
  const f = PAINTBALL_FIELD
  return x >= f.x1 && x <= f.x2 && y >= f.y1 && y <= f.y2
}

/** Paint shot (the server has already computed where the paintball stops). */
export interface Shot {
  from: string
  x: number
  y: number
  dir: Dir
  /** Tiles traveled until it stops. */
  dist: number
  /** Who got hit (null = missed). */
  hit: string | null
  /** Stopped on a barricade/net (the splat stays on it, not on the ground). */
  wall: boolean
  /** Paint color (the shooter's color). */
  color: string
}
