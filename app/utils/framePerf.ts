/**
 * Canvas loop measurement for the diagnostics panel. Plain object (no reactivity):
 * written every frame; the panel reads and resets it once per second.
 */
export const framePerf = { frames: 0, drawMs: 0, maxDrawMs: 0, maxGapMs: 0 }
