import { inRing } from './arena'
import { inPaintballField } from './paintball'

/** Electric scooter (hold Shift): ms per tile — walking is 150. */
export const SCOOTER_STEP_MS = 75

/** Scooter only outside the combat areas (ring and paintball field). */
export function canRideScooter(x: number, y: number): boolean {
  return !inRing(x, y) && !inPaintballField(x, y)
}
