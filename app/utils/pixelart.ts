/**
 * 16-bit pixel art generated in code (no external assets).
 * Everything is drawn in "art pixels" (16×16 tiles) and then scaled up
 * by an integer factor with imageSmoothing turned off.
 */

export const PX = 16
const OUTLINE = '#1c1830'
type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------- utilities

export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

const mirror = (half: string) => half + [...half].reverse().join('')

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

function paintRows(ctx: Ctx, rows: readonly string[], pal: Record<string, string>, ox = 0, oy = 0) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]!]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(ox + x, oy + y, 1, 1)
    }
  })
}

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

/** Box with a 1px outline. */
function box(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, hi?: string) {
  rect(ctx, x, y, w, h, OUTLINE)
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill)
  if (hi) rect(ctx, x + 1, y + 1, w - 2, 1, hi)
}

const hash = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000

// ---------------------------------------------------------------- characters

const SHADOW = ['...xxxxxxxxxx...', '..xxxxxxxxxxxx..', '...xxxxxxxxxx...']
const RING_ROWS = ['...gggggggggg...', '.gg..........gg.', 'g..............g', '.gg..........gg.', '...gggggggggg...']

const shadowSprite = once(() => {
  const [c, ctx] = canvas(16, 3)
  paintRows(ctx, SHADOW, { x: 'rgba(20,10,40,0.3)' })
  return c
})

const ringSprites: Record<string, HTMLCanvasElement> = {}
function ringSprite(color: string) {
  if (!ringSprites[color]) {
    const [c, ctx] = canvas(16, 5)
    paintRows(ctx, RING_ROWS, { g: color })
    ringSprites[color] = c
  }
  return ringSprites[color]!
}

function once<T>(fn: () => T): () => T {
  let v: T | undefined
  return () => (v ??= fn())
}

/** Draws a character with feet at tile (ax, ay) in art pixels. */
export function drawCharacter(ctx: Ctx, look: AvatarLook, dir: Dir, frame: number, ax: number, ay: number, ring?: string, scooter = false) {
  ctx.drawImage(shadowSprite(), ax, ay + 12)
  if (ring) ctx.drawImage(ringSprite(ring), ax, ay + 11)
  if (scooter) {
    // Standing on the scooter: still (no stride), 3px above the ground
    ctx.drawImage(scooterSprite(dir, 'back'), ax, ay)
    ctx.drawImage(characterSprite(look, dir, 0), ax, ay - 13)
    ctx.drawImage(scooterSprite(dir, 'front'), ax, ay)
    return
  }
  const bob = frame === 0 ? 0 : -1
  ctx.drawImage(characterSprite(look, dir, frame), ax, ay - 10 + bob)
}

// ---------------------------------------------------------------- electric scooter

/** k outline, b body, B dark body, g LED, w tire, h hub, y headlight, a grip. */
const SCOOTER_PAL = { k: OUTLINE, b: '#4a4a5e', B: '#33334a', g: '#5af0c8', w: '#26222e', h: '#8a8aa0', y: '#f8e070', a: '#1c1830' }
/** Side view (facing left): handlebar in front, deck under the feet (y 0 = top of the tile). */
const SCOOTER_SIDE = [
  '................',
  '................',
  'aak.............',
  '.kbk............',
  '.kbk............',
  '.kbk............',
  '..kbk...........',
  '..kbk...........',
  '..kbk...........',
  '..kbk...........',
  '..kykkkkkkkkkk..',
  '..kbggggggggbkk.',
  '.kwwkkkkkkkkwwk.',
  '.kwhwk....kwhwk.',
  '..kwk......kwk..',
]
/** Front view: stem and handlebar pass in front of the body. */
const SCOOTER_DOWN_FRONT = [
  '................',
  '................',
  '................',
  'aakkkkkkkkkkkkaa',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '.......kk.......',
  '......kykk......',
  '....kkbbbbkk....',
  '....kggggggk....',
  '......kwwk......',
  '......kwwk......',
]
/** Back view: handlebar behind the body (only the ends show). */
const SCOOTER_UP_BACK = [
  '................',
  '................',
  '................',
  'aakkkkkkkkkkkkaa',
  '.......kk.......',
]
const SCOOTER_UP_FRONT = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '....kkbbbbkk....',
  '....kBggggBk....',
  '......kwwk......',
  '......kwwk......',
]

const scooterSprites = new Map<string, HTMLCanvasElement>()
function scooterSprite(dir: Dir, layer: 'back' | 'front') {
  const key = `${dir}|${layer}`
  let c = scooterSprites.get(key)
  if (!c) {
    const rows = dir === 'up'
      ? (layer === 'back' ? SCOOTER_UP_BACK : SCOOTER_UP_FRONT)
      : layer === 'back' ? [] : dir === 'down' ? SCOOTER_DOWN_FRONT : SCOOTER_SIDE
    const [cv, ctx] = canvas(16, 16)
    paintRows(ctx, dir === 'right' ? rows.map(r => [...r].reverse().join('')) : rows, SCOOTER_PAL)
    scooterSprites.set(key, cv)
    c = cv
  }
  return c
}

// ---------------------------------------------------------------- UI icons (overlay)

export const ICON_MIC_OFF = [
  'r..www..',
  '.r.www..',
  '..rwww..',
  'w.wrww.w',
  'w.wwrw.w',
  '.wwwwrw.',
  '...w..r.',
  '.wwwww.r',
]
export const ICON_SCREEN = [
  'wwwwwwww',
  'wbbbbbbw',
  'wbbbbbbw',
  'wbbbbbbw',
  'wwwwwwww',
  '...ww...',
  '.wwwwww.',
]

export function drawIcon(ctx: Ctx, rows: readonly string[], x: number, y: number, unit: number, pal: Record<string, string>) {
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const color = pal[row[rx]!]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(x + rx * unit, y + ry * unit, unit, unit)
    }
  })
}

// ---------------------------------------------------------------- tiles

const PLANT = [
  '........', '......kk', '....kkll', '...klggl', '..klgggg', '.klggGgg', '.kgggGGg', 'kglgGggG',
  'kggGgglg', '.kGggGgg', '..kGGGkk', '...kkkkk', '...ktttt', '....kttt', '....ktTT', '.....kkk',
].map(mirror)
const PLANT_PAL = { k: OUTLINE, g: '#3aa04a', G: '#22743a', l: '#7ad05a', t: '#d0703a', T: '#a04e28' }

const CARPETS: Record<string, [string, string, string]> = {
  'sala-1': ['#4a8a5a', '#3c7a4c', '#62a272'],
  'sala-2': ['#4a6aa8', '#3c5c96', '#6282be'],
  'diretoria': ['#8a3a4a', '#782e3e', '#a2526a'],
  'auditorio': ['#5a4a8a', '#4c3e7a', '#7262a2'],
  'paintball': ['#4a5248', '#3e463c', '#5e685c'],
  'sala-3': ['#3a8a8a', '#2e7a7a', '#52a2a2'],
}
const DEFAULT_CARPET: [string, string, string] = ['#6a7a98', '#5e6e8a', '#8494b2']

const FLOOR_CHARS = new Set(['.', ',', '_', '~', '=', ':', '^', ';'])

function baseFloor(x: number, y: number): string {
  for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
    const t = mapTileAt(x + dx, y + dy)
    if (FLOOR_CHARS.has(t)) return t === '=' ? '.' : t
  }
  return '.'
}

function floorWood(ctx: Ctx, px: number, py: number, x: number, y: number) {
  rect(ctx, px, py, 16, 16, '#e0bc90')
  for (let b = 0; b < 4; b++) {
    const by = py + b * 4
    rect(ctx, px, by, 16, 1, '#ecccA4')
    rect(ctx, px, by + 3, 16, 1, '#c49a6c')
    rect(ctx, px + ((b * 7 + x * 5 + y * 11) % 16), by, 1, 3, '#c49a6c')
  }
}

function floorCarpet(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const [base, dark, light] = CARPETS[zoneAt(x, y)?.id ?? ''] ?? DEFAULT_CARPET
  rect(ctx, px, py, 16, 16, base)
  for (let j = 0; j < 16; j += 4) {
    for (let i = 0; i < 16; i += 4) {
      const off = (j / 4) % 2 ? 2 : 0
      rect(ctx, px + i + off, py + j, 1, 1, light)
      rect(ctx, px + i + 2 - off, py + j + 2, 1, 1, dark)
    }
  }
}

function floorKitchen(ctx: Ctx, px: number, py: number, x: number, y: number) {
  for (let qy = 0; qy < 2; qy++) {
    for (let qx = 0; qx < 2; qx++) {
      const light = (x * 2 + qx + y * 2 + qy) % 2 === 0
      rect(ctx, px + qx * 8, py + qy * 8, 8, 8, light ? '#f2f4f8' : '#c4cede')
      rect(ctx, px + qx * 8, py + qy * 8, 8, 1, light ? '#ffffff' : '#d4dcea')
    }
  }
}

function floorRug(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const isRug = (t: string) => t === '~' || t === 'T'
  const up = !isRug(mapTileAt(x, y - 1))
  const down = !isRug(mapTileAt(x, y + 1))
  const left = !isRug(mapTileAt(x - 1, y))
  const right = !isRug(mapTileAt(x + 1, y))
  rect(ctx, px, py, 16, 16, '#b4405c')
  for (let j = 0; j < 16; j += 4) {
    for (let i = 0; i < 16; i += 4) {
      rect(ctx, px + i + 1, py + j + 2, 1, 1, '#d0607a')
      rect(ctx, px + i + 2, py + j + 1, 1, 1, '#d0607a')
      rect(ctx, px + i + 3, py + j + 2, 1, 1, '#d0607a')
      rect(ctx, px + i + 2, py + j + 3, 1, 1, '#d0607a')
    }
  }
  const gold = '#e8b850'
  const edge = '#6e1e34'
  if (up) { rect(ctx, px, py, 16, 1, edge); rect(ctx, px, py + 2, 16, 1, gold) }
  if (down) { rect(ctx, px, py + 15, 16, 1, edge); rect(ctx, px, py + 13, 16, 1, gold) }
  if (left) { rect(ctx, px, py, 1, 16, edge); rect(ctx, px + 2, py + (up ? 2 : 0), 1, 16 - (up ? 2 : 0) - (down ? 2 : 0), gold) }
  if (right) { rect(ctx, px + 15, py, 1, 16, edge); rect(ctx, px + 13, py + (up ? 2 : 0), 1, 16 - (up ? 2 : 0) - (down ? 2 : 0), gold) }
}

/** Rubber gym floor. */
function floorGym(ctx: Ctx, px: number, py: number, x: number, y: number) {
  rect(ctx, px, py, 16, 16, '#3e4252')
  for (let i = 0; i < 7; i++) rect(ctx, px + ((i * 7 + x * 3) % 16), py + ((i * 5 + y * 11) % 16), 1, 1, i % 2 ? '#4e5266' : '#33364a')
  if ((x + y) % 4 === 0) rect(ctx, px, py, 16, 1, '#36394a')
}

/** Ring canvas with a logo in the center. */
function floorRing(ctx: Ctx, px: number, py: number, x: number, y: number) {
  rect(ctx, px, py, 16, 16, '#3a6ad0')
  rect(ctx, px, py, 16, 1, '#4a7ae0')
  if ((x + y) % 2 === 0) rect(ctx, px + 7, py + 7, 2, 2, '#4a7ae0')
  const cx = (RING.x1 + RING.x2 + 1) / 2
  const cy = (RING.y1 + RING.y2 + 1) / 2
  // central circle: light ring drawn pixel by pixel
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      const d = Math.hypot(x + (i + 0.5) / 16 - cx, (y + (j + 0.5) / 16 - cy) * 1.25)
      if (d > 1.7 && d < 1.95) rect(ctx, px + i, py + j, 1, 1, '#9ab8f8')
      else if (d < 0.45) rect(ctx, px + i, py + j, 1, 1, '#5a8ae8')
    }
  }
}

/** Paintball synthetic grass: mowing stripes and midfield line. */
function floorTurf(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const f = PAINTBALL_FIELD
  rect(ctx, px, py, 16, 16, Math.floor((y - f.y1) / 2) % 2 ? '#3a9a48' : '#42a852')
  for (let i = 0; i < 6; i++) {
    const h = hash(x * 7 + i, y * 3 + i)
    rect(ctx, px + (h % 16), py + ((h >> 4) % 15), 1, 2, i % 2 ? '#56c066' : '#2e8a3c')
  }
  const mid = Math.ceil((f.y1 + f.y2) / 2)
  if (y === mid) for (let i = 0; i < 16; i += 4) rect(ctx, px + i, py, 2, 1, '#e8f4e0')
}

function drawFloor(ctx: Ctx, kind: string, px: number, py: number, x: number, y: number) {
  if (kind === ':') floorGym(ctx, px, py, x, y)
  else if (kind === ';') floorTurf(ctx, px, py, x, y)
  else if (kind === '^') floorRing(ctx, px, py, x, y)
  else if (kind === ',') floorCarpet(ctx, px, py, x, y)
  else if (kind === '_') floorKitchen(ctx, px, py, x, y)
  else if (kind === '~') floorRug(ctx, px, py, x, y)
  else floorWood(ctx, px, py, x, y)
}

function drawWall(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const below = mapTileAt(x, y + 1)
  // wall above the gap between floors is "top", has no face
  const face = y + 1 < MAP_H && below !== '#' && below !== ' '
  if (!face) {
    rect(ctx, px, py, 16, 16, '#3a3a5e')
    rect(ctx, px, py, 16, 1, '#4c4c78')
    if (mapTileAt(x, y - 1) !== '#') rect(ctx, px, py, 16, 2, '#56568a')
    rect(ctx, px + ((x * 5 + y * 3) % 12) + 2, py + 6 + ((x + y) % 5), 1, 1, '#32324f')
    return
  }
  // front face of the wall (3/4 view): top, wallpaper, baseboard
  rect(ctx, px, py, 16, 3, '#3a3a5e')
  rect(ctx, px, py, 16, 1, '#4c4c78')
  rect(ctx, px, py + 3, 16, 10, '#efe2c4')
  for (let i = 0; i < 16; i += 4) rect(ctx, px + i + 1, py + 3, 1, 10, '#e2d2ae')
  rect(ctx, px, py + 3, 16, 1, '#c8b48a')
  rect(ctx, px, py + 12, 16, 1, '#c8b48a')
  rect(ctx, px, py + 13, 16, 3, '#8a5e3a')
  rect(ctx, px, py + 13, 16, 1, '#a87448')

  // windows on the top wall of each floor
  if ((y === 0 || mapTileAt(x, y - 1) === ' ') && x % 3 === 1) {
    // window
    box(ctx, px + 2, py + 4, 12, 8, '#9ad4f4')
    rect(ctx, px + 3, py + 5, 10, 1, '#d8f0ff')
    rect(ctx, px + 4, py + 7, 1, 1, '#ffffff')
    rect(ctx, px + 5, py + 6, 1, 1, '#ffffff')
    rect(ctx, px + 8, py + 5, 1, 6, OUTLINE)
  }
  else if (y === 9 && x % 6 === 3) {
    // picture frame
    box(ctx, px + 3, py + 4, 10, 8, '#e8b850')
    rect(ctx, px + 4, py + 5, 8, 6, '#7ac0f0')
    rect(ctx, px + 4, py + 9, 8, 2, '#4a9a4a')
    rect(ctx, px + 6, py + 7, 3, 2, '#3a7a3a')
    rect(ctx, px + 10, py + 6, 1, 1, '#ffe080')
  }
  else if (x % 7 === 3 && mapTileAt(x, y + 1) === ':') {
    // fight poster (arena's top wall, the only one with a gym floor below)
    box(ctx, px + 3, py + 3, 10, 10, '#e83a3a')
    rect(ctx, px + 5, py + 5, 6, 2, '#f8d030')
    rect(ctx, px + 6, py + 8, 4, 3, '#f2c494')
    rect(ctx, px + 6, py + 8, 4, 1, '#1c1830')
  }
  else if (y === 9 && x === 21) {
    // clock
    box(ctx, px + 4, py + 4, 8, 8, '#ffffff')
    rect(ctx, px + 7, py + 5, 1, 4, OUTLINE)
    rect(ctx, px + 8, py + 8, 2, 1, OUTLINE)
  }
}

interface DeskOpts {
  style: DeskStyle
  ownerColor: string
}

const RAINBOW = ['#e83a3a', '#f08a2a', '#f8d030', '#38b048', '#3ad0f0', '#3a7ae8', '#9a4ae0']

/** 1px horizontal RGB LED strip. */
function rgbStrip(ctx: Ctx, x: number, y: number, w: number) {
  for (let i = 0; i < w; i++) rect(ctx, x + i, y, 1, 1, RAINBOW[Math.floor((i * RAINBOW.length) / w)]!)
}

function drawMonitor(ctx: Ctx, px: number, py: number, type: number, front: boolean) {
  const screen = (x: number, y: number, w: number, h: number) => {
    rect(ctx, x, y, w, h, '#4aa8e8')
    rect(ctx, x + 1, y + 1, Math.max(1, Math.floor(w / 2)), 1, '#bfe6ff')
    rect(ctx, x + 1, y + 3, Math.max(1, w - 3), 1, '#8ad0ff')
  }
  if (type === 9) return // Ronaldo: empty desk
  const back = '#4a4a5e'
  const backHi = '#6a6a82'
  if (!front) {
    // from behind
    if (type === 1) {
      box(ctx, px - 2, py + 1, 10, 7, '#4a4a5e', '#6a6a82')
      box(ctx, px + 8, py + 1, 10, 7, '#4a4a5e', '#6a6a82')
    }
    else if (type === 2) {
      box(ctx, px + 3, py + 2, 10, 6, '#c8ccd8', '#e4e6ee')
      rect(ctx, px + 7, py + 4, 2, 2, '#9aa2bc')
    }
    else if (type === 3) box(ctx, px - 4, py + 1, 24, 7, '#4a4a5e', '#6a6a82')
    else if (type === 4) box(ctx, px + 2, py, 12, 9, '#c8bc9a', '#e0d6ba')
    else if (type === 5) {
      box(ctx, px - 1, py + 1, 12, 7, back, backHi)
      box(ctx, px + 11, py - 2, 7, 10, back, backHi)
    }
    else if (type === 6) {
      box(ctx, px + 1, py, 14, 9, '#d8dae4', '#f0f2f8')
      rect(ctx, px + 7, py + 3, 2, 2, '#a8acc0')
    }
    else if (type === 7) {
      box(ctx, px - 3, py + 1, 22, 7, '#1c1c28', '#2e2e3e')
      rgbStrip(ctx, px - 2, py + 6, 20)
    }
    else if (type === 8) {
      box(ctx, px - 5, py + 2, 6, 6, back, backHi)
      box(ctx, px + 1, py + 1, 14, 7, back, backHi)
      box(ctx, px + 15, py + 2, 6, 6, back, backHi)
    }
    else box(ctx, px + 2, py + 1, 12, 7, back, backHi)
    rect(ctx, px + 7, py + 8, 2, 2, OUTLINE)
    return
  }
  if (type === 1) {
    box(ctx, px - 2, py, 10, 8, '#2a2a3a')
    screen(px - 1, py + 1, 8, 5)
    box(ctx, px + 8, py, 10, 8, '#2a2a3a')
    screen(px + 9, py + 1, 8, 5)
  }
  else if (type === 2) {
    box(ctx, px + 3, py + 1, 10, 7, '#2a2a3a')
    screen(px + 4, py + 2, 8, 4)
    box(ctx, px + 2, py + 7, 12, 3, '#c8ccd8')
    rect(ctx, px + 4, py + 8, 8, 1, '#9aa2bc')
    return
  }
  else if (type === 3) {
    box(ctx, px - 4, py, 24, 8, '#2a2a3a')
    screen(px - 3, py + 1, 22, 5)
  }
  else if (type === 4) {
    // retro CRT with a green terminal
    box(ctx, px + 2, py - 1, 12, 10, '#d8ccb0', '#ece4cc')
    rect(ctx, px + 4, py + 1, 8, 5, '#1c3a24')
    rect(ctx, px + 5, py + 2, 4, 1, '#7af07a')
    rect(ctx, px + 5, py + 4, 2, 1, '#7af07a')
    rect(ctx, px + 10, py + 7, 1, 1, '#e83a3a')
  }
  else if (type === 5) {
    // lying-down monitor + one standing
    box(ctx, px - 1, py, 12, 8, '#2a2a3a')
    screen(px, py + 1, 10, 5)
    box(ctx, px + 11, py - 3, 7, 11, '#2a2a3a')
    screen(px + 12, py - 2, 5, 8)
  }
  else if (type === 6) {
    // silver all-in-one with a "chin"
    box(ctx, px + 1, py - 1, 14, 10, '#e4e6ee')
    rect(ctx, px + 2, py, 12, 6, '#1c1c28')
    screen(px + 3, py + 1, 10, 4)
    rect(ctx, px + 7, py + 7, 2, 1, '#a8acc0')
  }
  else if (type === 7) {
    // gamer ultrawide with LED under the screen
    box(ctx, px - 3, py, 22, 8, '#1c1c28')
    rect(ctx, px - 2, py + 1, 20, 5, '#2a1a4a')
    rect(ctx, px - 1, py + 2, 6, 1, '#e83ad0')
    rect(ctx, px + 7, py + 3, 8, 1, '#3ad0f0')
    rect(ctx, px + 2, py + 4, 4, 1, '#f8d030')
    rgbStrip(ctx, px - 2, py + 6, 20)
  }
  else if (type === 8) {
    box(ctx, px - 5, py + 1, 6, 7, '#2a2a3a')
    screen(px - 4, py + 2, 4, 4)
    box(ctx, px + 1, py, 14, 8, '#2a2a3a')
    screen(px + 2, py + 1, 12, 5)
    box(ctx, px + 15, py + 1, 6, 7, '#2a2a3a')
    screen(px + 16, py + 2, 4, 4)
  }
  else {
    box(ctx, px + 2, py, 12, 8, '#2a2a3a')
    screen(px + 3, py + 1, 10, 5)
  }
  rect(ctx, px + 7, py + 8, 2, 1, OUTLINE)
  rect(ctx, px + 4, py + 9, 8, 1, '#e4e4ec')
}

const DECOR_SPRITES: Record<number, { rows: string[], pal: Record<string, string> }> = {
  2: {
    rows: ['.k...k..', 'kok.kok.', 'kooooook', 'koeooeok', 'koowwook', '.kooook.', 'kooOOook', 'kkkkkkkk'],
    pal: { k: OUTLINE, o: '#f0a040', O: '#c07020', e: '#38a048', w: '#fff4e0' },
  },
  3: {
    rows: ['..kkk...', '.kyyyk..', '.kyykyrr', 'kkyyyyk.', 'kyyyyyyk', 'kyyyyyyk', '.kkkkkk.'],
    pal: { k: OUTLINE, y: '#f8d030', r: '#f08030' },
  },
  4: {
    rows: ['kkkkkkkk', 'kyYyyyyk', '.kyyyyk.', '..kyyk..', '...kk...', '..kyyk..', '.kkkkkk.', '.kuuuuk.'],
    pal: { k: OUTLINE, y: '#f0c040', Y: '#fff0a0', u: '#7a4a2a' },
  },
  6: {
    rows: ['..kk....', '.kggk...', '.kggk.k.', '.kggkkgk', '.kgggggk', '.kggkkk.', 'ktttttk.', '.kkkkk..'],
    pal: { k: OUTLINE, g: '#4aa860', t: '#d0703a' },
  },
  10: {
    rows: ['.kkkkkk.', '.krrrrwk', 'kkkkkkkk', 'kbbbbbwk', 'kkkkkkkk', '.kggggwk', '.kkkkkk.'],
    pal: { k: OUTLINE, r: '#d04a4a', b: '#3a7ae8', g: '#38a048', w: '#f4f0e0' },
  },
  11: {
    rows: ['..kkkk..', '.kbgbbk.', 'kbggbbbk', 'kbbbggbk', '.kbbgbk.', '..kkkk..', '...kk...', '.kuuuuk.'],
    pal: { k: OUTLINE, b: '#4a90e0', g: '#48b058', u: '#7a4a2a' },
  },
  12: {
    rows: ['..kkkk..', '..kppk..', '.kpbppk.', '.kpppbk.', '.kbpppk.', '.kppbpk.', '.kkkkkk.', 'kuuuuuuk'],
    pal: { k: OUTLINE, p: '#9a4ae0', b: '#f06aa8', u: '#c8ccd8' },
  },
  13: {
    rows: ['........', '.kkkkkkk', '.krkykbk', '.kkkkkkk', '.kgkwkrk', '.kkkkkkk', '.kykbkgk', '.kkkkkkk'],
    pal: { k: OUTLINE, r: '#e83a3a', y: '#f8d030', b: '#3a7ae8', g: '#38b048', w: '#f4f4f8' },
  },
  14: {
    rows: ['...kk...', '..kcck..', '.kkkkkk.', '.kbwbbk.', '.kbwbbk.', '.kbbbbk.', '.kbbbbk.', '.kkkkkk.'],
    pal: { k: OUTLINE, c: '#f06aa8', b: '#8ad0ff', w: '#e8f8ff' },
  },
  15: {
    rows: ['........', '..kkkk..', '.kpyppk.', 'kppkkpyk', 'kypkkppk', '.kppypk.', '..kkkk..', 'kwwwwwwk'],
    pal: { k: OUTLINE, p: '#f06aa8', y: '#f8d030', w: '#f4f4f8' },
  },
}

function drawDecor(ctx: Ctx, px: number, py: number, decor: number, ownerColor: string) {
  const sprite = DECOR_SPRITES[decor]
  if (sprite) {
    paintRows(ctx, sprite.rows, sprite.pal, px + 4, py + 1)
    return
  }
  if (decor === 0) {
    // mug in the owner's color
    box(ctx, px + 5, py + 3, 5, 6, ownerColor)
    rect(ctx, px + 10, py + 5, 1, 2, OUTLINE)
    rect(ctx, px + 6, py + 4, 3, 1, shade(ownerColor, 0.4))
  }
  else if (decor === 1) {
    box(ctx, px + 5, py + 5, 6, 4, '#d0703a')
    rect(ctx, px + 4, py + 1, 8, 4, '#3aa04a')
    rect(ctx, px + 5, py + 1, 3, 1, '#7ad05a')
    rect(ctx, px + 8, py + 3, 2, 1, '#22743a')
  }
  else if (decor === 8) {
    // lamp
    rect(ctx, px + 4, py + 8, 6, 1, OUTLINE)
    rect(ctx, px + 6, py + 4, 1, 4, '#4a4a5e')
    box(ctx, px + 4, py + 1, 7, 4, '#f0c040', '#ffe080')
  }
  else if (decor === 9) {
    // nothing
  }
  else if (decor === 5) {
    // photo frame
    box(ctx, px + 4, py + 1, 8, 8, '#e8b850')
    rect(ctx, px + 5, py + 2, 6, 6, '#7ac0f0')
    rect(ctx, px + 7, py + 3, 2, 2, '#f2c494')
    rect(ctx, px + 6, py + 5, 4, 3, ownerColor)
  }
  else drawPapers(ctx, px, py)
}

function drawPapers(ctx: Ctx, px: number, py: number) {
  rect(ctx, px + 4, py + 3, 7, 5, '#ffffff')
  rect(ctx, px + 4, py + 8, 7, 1, '#c8ccd8')
  rect(ctx, px + 5, py + 4, 4, 1, '#a0a8c0')
  rect(ctx, px + 5, py + 6, 3, 1, '#a0a8c0')
}

function drawDesk(ctx: Ctx, px: number, py: number, x: number, y: number, t = 'D', opts?: DeskOpts, part: 'all' | 'surface' | 'items' = 'all') {
  const top = mapTileAt(x, y - 1) !== t
  const bottom = mapTileAt(x, y + 1) !== t
  const left = mapTileAt(x - 1, y) !== t
  const right = mapTileAt(x + 1, y) !== t
  const finish = DESK_FINISHES[opts?.style.finish ?? 0] ?? DESK_FINISHES[0]
  const light = t === 'T' ? '#dcac6c' : finish.top
  const mid = t === 'T' ? '#c8965a' : finish.mid
  const front = t === 'T' ? '#9a6436' : finish.front

  if (part !== 'items') {
    rect(ctx, px, py, 16, 16, light)
    rect(ctx, px, py + 5, 16, 1, mid)
    rect(ctx, px, py + 11, 16, 1, mid)
    if (top) { rect(ctx, px, py, 16, 1, OUTLINE); rect(ctx, px, py + 1, 16, 1, shade(light, 0.25)) }
    if (left) rect(ctx, px, py, 1, 16, OUTLINE)
    if (right) rect(ctx, px + 15, py, 1, 16, OUTLINE)
    if (bottom) {
      rect(ctx, px, py + 10, 16, 6, front)
      rect(ctx, px, py + 10, 16, 1, OUTLINE)
      rect(ctx, px, py + 15, 16, 1, OUTLINE)
      if (left) rect(ctx, px, py + 10, 1, 6, OUTLINE)
      if (right) rect(ctx, px + 15, py + 10, 1, 6, OUTLINE)
      if (t === 'D') rect(ctx, px + 6, py + 12, 4, 1, shade(front, -0.35))
    }
    else if (t === 'D') {
      // face-to-face island: low glass divider between the two desks
      rect(ctx, px, py + 12, 16, 1, OUTLINE)
      rect(ctx, px, py + 13, 16, 3, '#a8c8e0')
      rect(ctx, px, py + 13, 16, 1, '#e0f0fc')
      rect(ctx, px + ((x * 5) % 10) + 3, py + 14, 2, 1, '#e0f0fc')
      if (left) rect(ctx, px, py + 12, 1, 4, OUTLINE)
      if (right) rect(ctx, px + 15, py + 12, 1, 4, OUTLINE)
    }
  }
  if (part === 'surface') return

  if (t === 'D') {
    const chairAbove = mapTileAt(x, y - 1) === 'c'
    const chairBelow = mapTileAt(x, y + 1) === 'c'
    if (chairAbove || chairBelow) drawMonitor(ctx, px, py, opts?.style.monitor ?? 0, chairBelow)
    else if (left) drawDecor(ctx, px, py, opts?.style.decorLeft ?? 8, opts?.ownerColor ?? '#ffffff')
    else if (right && opts) drawDecor(ctx, px, py, opts.style.decor, opts.ownerColor)
    else if (right && hash(x, y) % 2 === 0) drawDecor(ctx, px, py, 1, '#ffffff')
    else drawPapers(ctx, px, py)
  }
  else {
    const h = hash(x, y)
    if (zoneAt(x, y)?.id === 'cafe' || mapTileAt(x, y + 1) === '~' || mapTileAt(x, y - 1) === '~') {
      if (h % 2 === 0) {
        // cup
        rect(ctx, px + 6, py + 3, 4, 4, '#ffffff')
        rect(ctx, px + 6, py + 3, 4, 1, '#6a3a1a')
        rect(ctx, px + 10, py + 4, 1, 2, '#ffffff')
        rect(ctx, px + 6, py + 7, 4, 1, '#c8c8d4')
      }
    }
    else if (h % 3 === 0) {
      // papers / laptop
      rect(ctx, px + 3, py + 3, 7, 5, '#f4f4f8')
      rect(ctx, px + 4, py + 4, 5, 1, '#9aa4c0')
      rect(ctx, px + 4, py + 6, 3, 1, '#9aa4c0')
    }
    else if (h % 3 === 1 && !bottom) {
      box(ctx, px + 4, py + 2, 8, 6, '#50566e')
      rect(ctx, px + 5, py + 3, 6, 3, '#7ac0f0')
    }
  }
}

/** Seat models (index into CHAIR_MODELS); seen from above, same in every direction. */
const CHAIR_MODEL_SPRITES: Record<number, { y: number, rows: string[] }> = {
  1: { // pouf
    y: 4,
    rows: ['....kkkkkkkk....', '..kkhhhhhhhhkk..', '.khhsssssssshhk.', '.khssddddddsshk.', '.kssddddddddssk.', '.ksssddddddsssk.',
      'kssssssssssssssk', 'kdssssssssssssdk', '.kddssssssssddk.', '..kkddddddddkk..', '....kkkkkkkk....'],
  },
  2: { // pilates ball
    y: 2,
    rows: ['.....kkkkkk.....', '...kkhhsssskk...', '..khhssssssssk..', '..khssssssssdk..', '.khssssssssssdk.', '.ksssssssssssdk.', '.ksssssssssssdk.',
      '.ksssssssssssdk.', '.kssssssssssddk.', '..kssssssssddk..', '..kdssssssdddk..', '...kkddddddkk...', '.....kkkkkk.....'],
  },
  3: { // stool
    y: 4,
    rows: ['....kkkkkkkk....', '...khhhhhhhhk...', '...kssssssssk...', '...kssssssssk...', '...kddddddddk...', '....kkkkkkkk....',
      '....km....mk....', '....km....mk....', '....kmmmmmmk....', '....km....mk....', '....kk....kk....'],
  },
}

function drawChair(ctx: Ctx, px: number, py: number, x: number, y: number, custom?: { color: string, accent?: string, model?: number }) {
  const zone = zoneAt(x, y)?.id
  const seat = custom?.color ?? (zone === 'auditorio' ? '#c0384a' : zone === 'cafe' ? '#b0784a' : '#4a5a82')
  const back = shade(seat, -0.28)
  const hi = shade(seat, 0.3)
  const model = CHAIR_MODEL_SPRITES[custom?.model ?? 0]
  if (model) {
    paintRows(ctx, model.rows, { k: OUTLINE, s: seat, h: hi, d: back, m: '#7a7a8e' }, px, py + model.y)
    return
  }
  const isTable = (t: string) => t === 'D' || t === 'T'
  const below = mapTileAt(x, y + 1)
  const accent = custom?.accent

  if (isTable(below)) {
    // from behind, facing up (turned toward the desk below)
    box(ctx, px + 3, py + 1, 10, 6, back, shade(back, 0.25))
    if (accent) { rect(ctx, px + 5, py + 2, 1, 4, accent); rect(ctx, px + 10, py + 2, 1, 4, accent) }
    box(ctx, px + 3, py + 6, 10, 6, seat, hi)
    rect(ctx, px + 4, py + 12, 1, 2, OUTLINE)
    rect(ctx, px + 11, py + 12, 1, 2, OUTLINE)
  }
  else if (isTable(mapTileAt(x - 1, y)) || isTable(mapTileAt(x + 1, y))) {
    // side
    const tableLeft = isTable(mapTileAt(x - 1, y))
    box(ctx, px + 3, py + 5, 10, 7, seat, hi)
    box(ctx, tableLeft ? px + 11 : px + 2, py + 1, 3, 12, back, shade(back, 0.25))
    rect(ctx, px + 4, py + 12, 1, 2, OUTLINE)
    rect(ctx, px + 11, py + 12, 1, 2, OUTLINE)
  }
  else {
    // from the front, facing up (desk above or audience looking at the screen)
    box(ctx, px + 3, py + 3, 10, 6, seat, hi)
    box(ctx, px + 3, py + 8, 10, 6, back, shade(back, 0.25))
    if (accent) { rect(ctx, px + 5, py + 9, 1, 4, accent); rect(ctx, px + 10, py + 9, 1, 4, accent) }
    rect(ctx, px + 4, py + 14, 1, 1, OUTLINE)
    rect(ctx, px + 11, py + 14, 1, 1, OUTLINE)
  }
}

/** Rug pattern on its own canvas (w×h), so the shape can be cut out afterwards. */
function paintRug(ctx: Ctx, name: string, colors: readonly string[], w: number, h: number, ownerColor: string) {
  const [c0 = ownerColor, c1 = shade(ownerColor, 0.55), c2 = c1] = colors
  if (name === 'Arco-íris') {
    const bands = ['#e83a3a', '#f08a2a', '#f8d030', '#38b048', '#3a7ae8', '#7a4ab0', '#e070a0']
    bands.forEach((c, i) => rect(ctx, 0, i * 2, w, 2, c))
  }
  else if (name === 'Xadrez') {
    for (let j = 0; j < h; j += 4) {
      for (let i = 0; i < w; i += 4) rect(ctx, i, j, Math.min(4, w - i), Math.min(4, h - j), ((i + j) / 4) % 2 ? c0 : c1)
    }
  }
  else if (name === 'Listrado') {
    for (let i = 0; i < w; i += 4) rect(ctx, i, 0, Math.min(4, w - i), h, (i / 4) % 2 ? c1 : c0)
  }
  else if (name === 'Persa') {
    rect(ctx, 0, 0, w, h, c2)
    rect(ctx, 1, 1, w - 2, h - 2, c0)
    rect(ctx, 2, 2, w - 4, 1, c1)
    rect(ctx, 2, h - 3, w - 4, 1, c1)
    rect(ctx, 2, 2, 1, h - 4, c1)
    rect(ctx, w - 3, 2, 1, h - 4, c1)
    const diamond = (cx: number, r: number, color: string) => {
      for (let j = -r; j <= r; j++) {
        const half = (r - Math.abs(j)) * 2
        rect(ctx, cx - half - 1, Math.floor(h / 2) + j, half * 2 + 2, 1, color)
      }
    }
    diamond(w / 2, 3, c1)
    diamond(w / 2, 2, c2)
    diamond(w / 2, 0, c1)
    diamond(8, 1, c1)
    diamond(w - 8, 1, c1)
  }
  else if (name === 'Felpudo') {
    rect(ctx, 0, 0, w, h, c0)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (hash(i, j) % 4 === 0) rect(ctx, i, j, 1, 1, c1)
    // frayed edge
    for (let i = 0; i < w; i++) {
      if (hash(i, 99) % 3 === 0) ctx.clearRect(i, 0, 1, 1)
      if (hash(i, 77) % 3 === 0) ctx.clearRect(i, h - 1, 1, 1)
    }
    for (let j = 0; j < h; j++) {
      if (hash(55, j) % 3 === 0) ctx.clearRect(0, j, 1, 1)
      if (hash(33, j) % 3 === 0) ctx.clearRect(w - 1, j, 1, 1)
    }
  }
  else if (name === 'Grama') {
    rect(ctx, 0, 0, w, h, c0)
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const n = hash(i, j) % 9
        if (n === 0) rect(ctx, i, j, 1, 1, c1)
        else if (n === 1) rect(ctx, i, j, 1, 1, c2)
      }
    }
  }
  else if (name === 'Oncinha') {
    rect(ctx, 0, 0, w, h, c0)
    for (let j = 1, row = 0; j < h - 2; j += 4, row++) {
      for (let i = row % 2 ? 1 : 4; i < w - 2; i += 7) {
        // rosette: ring without the corners, with a darker center
        const jx = i + (hash(i, j) % 2)
        rect(ctx, jx + 1, j, 1, 1, c1)
        rect(ctx, jx, j + 1, 1, 1, c1)
        rect(ctx, jx + 2, j + 1, 1, 1, c1)
        rect(ctx, jx + 1, j + 2, 1, 1, c1)
        rect(ctx, jx + 1, j + 1, 1, 1, c2)
      }
    }
  }
  else if (name === 'Gamer') {
    rect(ctx, 0, 0, w, h, c0)
    rect(ctx, 1, 1, w - 2, 1, c1)
    rect(ctx, 1, h - 2, w - 2, 1, c1)
    rect(ctx, 1, 1, 1, h - 2, c1)
    rect(ctx, w - 2, 1, 1, h - 2, c1)
    rect(ctx, 3, 3, w - 6, 1, c2)
    rect(ctx, 3, h - 4, w - 6, 1, c2)
    rect(ctx, 3, 3, 1, h - 6, c2)
    rect(ctx, w - 4, 3, 1, h - 6, c2)
    // controller in the middle
    rect(ctx, w / 2 - 5, 6, 10, 3, c1)
    rect(ctx, w / 2 - 4, 7, 1, 1, c0)
    rect(ctx, w / 2 + 3, 7, 1, 1, c2)
  }
  else {
    // plain with a stripe (includes "Na sua cor" ("In your color"), with no fixed colors)
    rect(ctx, 0, 0, w, h, c0)
    rect(ctx, 2, 2, w - 4, 1, c1)
    rect(ctx, 2, h - 3, w - 4, 1, c1)
    rect(ctx, 2, 2, 1, h - 4, c1)
    rect(ctx, w - 3, 2, 1, h - 4, c1)
    for (let i = 6; i < w - 6; i += 6) rect(ctx, i, Math.floor(h / 2) - 1, 2, 2, c1)
  }
}

/** Personal-space rug (3-tile strip in front of the desk). */
function drawDeskRug(ctx: Ctx, x0: number, y0: number, style: number, shape: number, ownerColor: string) {
  const rug = RUG_STYLES[style]
  if (!rug || style === 0) return
  const w = PX * 3 - 2
  const h = PX - 2
  const [c, rctx] = canvas(w, h)
  paintRug(rctx, rug.name, rug.colors, w, h, ownerColor)
  if (shape === 1 || shape === 2) {
    // oval fills the whole strip; round goes around the chair
    const rx = shape === 1 ? w / 2 : h / 2 + 4
    const ry = h / 2
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const dx = (i + 0.5 - w / 2) / rx
        const dy = (j + 0.5 - h / 2) / ry
        if (dx * dx + dy * dy > 1) rctx.clearRect(i, j, 1, 1)
      }
    }
  }
  const x = x0 + 1
  const y = y0 + 1
  ctx.drawImage(c, x, y)
  if (shape !== 0) return
  // fringe at the ends
  for (let j = 1; j < h; j += 2) {
    rect(ctx, x - 1, y + j, 1, 1, '#f4f0e0')
    rect(ctx, x + w, y + j, 1, 1, '#f4f0e0')
  }
}

function drawSofa(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const fabric = '#5a70c8'
  const dark = '#3a4a96'
  const light = '#7a92e4'
  const S = (dx: number, dy: number) => mapTileAt(x + dx, y + dy) === 'S'
  const vertical = (S(0, -1) || S(0, 1)) && !S(-1, 0) && !S(1, 0)

  if (!vertical) {
    const leftEnd = !S(-1, 0)
    const rightEnd = !S(1, 0)
    rect(ctx, px, py + 1, 16, 14, OUTLINE)
    rect(ctx, px + (leftEnd ? 1 : 0), py + 2, 16 - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 6, dark)
    rect(ctx, px + (leftEnd ? 1 : 0), py + 2, 16 - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 1, shade(dark, 0.2))
    rect(ctx, px + (leftEnd ? 1 : 0), py + 8, 16 - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 4, fabric)
    rect(ctx, px + (leftEnd ? 1 : 0), py + 8, 16 - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 1, light)
    rect(ctx, px + (leftEnd ? 1 : 0), py + 12, 16 - (leftEnd ? 1 : 0) - (rightEnd ? 1 : 0), 2, dark)
    if (!rightEnd) rect(ctx, px + 15, py + 8, 1, 4, dark)
    if (leftEnd) box(ctx, px, py + 4, 4, 11, fabric, light)
    if (rightEnd) box(ctx, px + 12, py + 4, 4, 11, fabric, light)
    return
  }

  const topEnd = !S(0, -1)
  const bottomEnd = !S(0, 1)
  rect(ctx, px + 1, py, 14, 16, OUTLINE)
  rect(ctx, px + 9, py + (topEnd ? 1 : 0), 5, 16 - (topEnd ? 1 : 0) - (bottomEnd ? 1 : 0), dark)
  rect(ctx, px + 2, py + (topEnd ? 1 : 0), 7, 16 - (topEnd ? 1 : 0) - (bottomEnd ? 1 : 0), fabric)
  rect(ctx, px + 2, py + (topEnd ? 1 : 0), 1, 16 - (topEnd ? 1 : 0) - (bottomEnd ? 1 : 0), light)
  if (!bottomEnd) rect(ctx, px + 2, py + 15, 7, 1, dark)
  if (topEnd) box(ctx, px + 1, py, 14, 4, fabric, light)
  if (bottomEnd) box(ctx, px + 1, py + 12, 14, 4, fabric, light)
}

function drawCounter(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const left = mapTileAt(x - 1, y) !== 'K'
  const right = mapTileAt(x + 1, y) !== 'K'
  rect(ctx, px, py, 16, 16, OUTLINE)
  rect(ctx, px + (left ? 1 : 0), py + 1, 16 - (left ? 1 : 0) - (right ? 1 : 0), 5, '#eef0f6')
  rect(ctx, px + (left ? 1 : 0), py + 1, 16 - (left ? 1 : 0) - (right ? 1 : 0), 1, '#ffffff')
  rect(ctx, px + (left ? 1 : 0), py + 6, 16 - (left ? 1 : 0) - (right ? 1 : 0), 1, '#a8acc0')
  rect(ctx, px + (left ? 1 : 0), py + 7, 16 - (left ? 1 : 0) - (right ? 1 : 0), 8, '#b98256')
  box(ctx, px + 2, py + 8, 12, 7, '#a8703f')
  rect(ctx, px + (x % 2 ? 11 : 4), py + 10, 1, 2, '#f0d890')

  if (x === 40) {
    // coffee maker
    box(ctx, px + 4, py - 2, 8, 8, '#2a2a36')
    rect(ctx, px + 6, py + 2, 4, 2, '#5a5a6e')
    rect(ctx, px + 10, py, 1, 1, '#ff4a4a')
  }
  else if (x === 43) {
    // sink
    rect(ctx, px + 3, py + 2, 10, 3, '#8a98ac')
    rect(ctx, px + 4, py + 3, 8, 1, '#6a7890')
    rect(ctx, px + 7, py, 2, 2, '#c8ccd8')
  }
  else if (x === 37) {
    // microwave
    box(ctx, px + 2, py - 1, 11, 7, '#d8dae4')
    rect(ctx, px + 3, py + 1, 6, 3, '#2a2a36')
    rect(ctx, px + 10, py + 1, 1, 3, '#7a7e90')
  }
}

function drawShelf(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const left = mapTileAt(x - 1, y) !== 'B'
  const right = mapTileAt(x + 1, y) !== 'B'
  rect(ctx, px, py, 16, 16, OUTLINE)
  rect(ctx, px + (left ? 1 : 0), py + 1, 16 - (left ? 1 : 0) - (right ? 1 : 0), 14, '#7a4a28')
  const colors = ['#e83a5a', '#3a7ae8', '#f0c040', '#38b048', '#9a4ae0', '#f08a3a', '#e8e8f0']
  for (const sy of [1, 6, 11]) {
    rect(ctx, px + (left ? 2 : 0), py + sy, 16 - (left ? 2 : 0) - (right ? 2 : 0), 4, '#4a2a14')
    let bx = left ? 2 : 0
    let i = 0
    while (bx < (right ? 13 : 15)) {
      const h = hash(x * 3 + i, y + sy)
      const w = 1 + (h % 2)
      const bh = 3 + (h % 2)
      if (h % 7 !== 0) {
        rect(ctx, px + bx, py + sy + 4 - bh, w, bh, colors[h % colors.length]!)
        rect(ctx, px + bx, py + sy + 4 - bh, w, 1, shade(colors[h % colors.length]!, 0.35))
      }
      bx += w + (h % 5 === 0 ? 1 : 0)
      i++
    }
    rect(ctx, px + (left ? 1 : 0), py + sy + 4, 16 - (left ? 1 : 0) - (right ? 1 : 0), 1, '#a06a3a')
  }
}

function drawScreen(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const left = mapTileAt(x - 1, y) !== 'V'
  const right = mapTileAt(x + 1, y) !== 'V'
  rect(ctx, px, py + 1, 16, 11, OUTLINE)
  rect(ctx, px + (left ? 1 : 0), py + 2, 16 - (left ? 1 : 0) - (right ? 1 : 0), 9, '#2a2a3c')
  rect(ctx, px + (left ? 2 : 0), py + 3, 16 - (left ? 2 : 0) - (right ? 2 : 0), 7, '#2a5ab8')
  rect(ctx, px + (left ? 2 : 0), py + 3, 16 - (left ? 2 : 0) - (right ? 2 : 0), 1, '#4a7ad8')
  // content: little chart bars
  const h = hash(x, y)
  rect(ctx, px + 4, py + 9 - (h % 4) - 1, 2, (h % 4) + 1, '#8ad0ff')
  rect(ctx, px + 9, py + 9 - ((h >> 2) % 5) - 1, 2, ((h >> 2) % 5) + 1, '#f0c860')
  if (left) rect(ctx, px + 3, py + 4, 1, 1, '#bfe6ff')
}

function drawDoor(ctx: Ctx, px: number, py: number, x: number, y: number) {
  floorWood(ctx, px, py, x, y)
  const horizontal = mapTileAt(x, y - 1) !== '#' || mapTileAt(x, y + 1) !== '#'
  if (horizontal) {
    rect(ctx, px, py, 16, 2, '#8a5e3a')
    box(ctx, px + 2, py + 5, 12, 8, '#a8485a')
    rect(ctx, px + 3, py + 7, 10, 1, '#c8687a')
    rect(ctx, px + 3, py + 10, 10, 1, '#c8687a')
  }
  else {
    rect(ctx, px, py, 2, 16, '#8a5e3a')
    box(ctx, px + 4, py + 2, 8, 12, '#a8485a')
  }
}

/** Guild board on the arena wall: cork with colored pennants. */
function drawGuildBoard(ctx: Ctx) {
  const x = GUILD_BOARD.x1 * PX + 1
  const y = GUILD_BOARD.y1 * PX + 2
  const w = (GUILD_BOARD.x2 - GUILD_BOARD.x1 + 1) * PX - 2
  const h = 12
  rect(ctx, x, y, w, h, OUTLINE)
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#5a3a8a')
  rect(ctx, x + 1, y + 1, w - 2, 1, '#7a5ab0')
  rect(ctx, x + 3, y + 3, w - 6, h - 6, '#c89a5a')
  const flags = ['#e83a5a', '#3a7ae8', '#38b048', '#f0c040', '#9a4ae0', '#e86a2a']
  flags.forEach((c, i) => {
    const fx = x + 5 + i * 9
    if (fx + 6 > x + w - 3) return
    rect(ctx, fx, y + 3, 6, 4, c)
    rect(ctx, fx + 1, y + 7, 4, 1, c)
    rect(ctx, fx + 2, y + 8, 2, 1, c)
    rect(ctx, fx + 2, y + 4, 2, 2, shade(c, 0.45))
  })
  rect(ctx, x + 1, y + h, w, 1, 'rgba(28,24,48,0.25)')
}

/** Ring ropes and posts. */
function drawRingRopes(ctx: Ctx) {
  const x1 = RING.x1 * PX
  const y1 = RING.y1 * PX
  const x2 = (RING.x2 + 1) * PX
  const y2 = (RING.y2 + 1) * PX
  const ropes = ['#e83a3a', '#f4f4f8', '#3a7ae8']
  ropes.forEach((c, i) => {
    const o = 2 + i * 3
    rect(ctx, x1, y1 - 10 + o, x2 - x1, 1, c) // back rope
    rect(ctx, x1, y2 - 6 + o - 3, x2 - x1, 1, c) // front rope
    rect(ctx, x1 - 1, y1 - 10 + o, 1, y2 - y1 + 4, shade(c, -0.2))
    rect(ctx, x2, y1 - 10 + o, 1, y2 - y1 + 4, shade(c, -0.2))
  })
  for (const [px, py, c] of [[x1 - 3, y1 - 12, '#e83a3a'], [x2 - 2, y1 - 12, '#3a7ae8'], [x1 - 3, y2 - 10, '#3a7ae8'], [x2 - 2, y2 - 10, '#e83a3a']] as const) {
    rect(ctx, px, py, 5, 14, OUTLINE)
    rect(ctx, px + 1, py + 1, 3, 12, c)
    rect(ctx, px + 1, py + 1, 1, 12, shade(c, 0.35))
  }
}

/** Cork board hung on the wall face (drawn on top of the walls). */
/** Notice board hung on the hallway wall. */
function drawNoticeBoard(ctx: Ctx) {
  const x = NOTICE_BOARD.x1 * PX + 1
  const y = NOTICE_BOARD.y1 * PX + 2
  const w = (NOTICE_BOARD.x2 - NOTICE_BOARD.x1 + 1) * PX - 2
  const h = 12
  rect(ctx, x, y, w, h, OUTLINE)
  rect(ctx, x + 1, y + 1, w - 2, h - 2, '#8a5a32')
  rect(ctx, x + 1, y + 1, w - 2, 1, '#b07a48')
  rect(ctx, x + 3, y + 3, w - 6, h - 6, '#c89a5a')
  for (let i = 0; i < 14; i++) rect(ctx, x + 4 + ((i * 11) % (w - 8)), y + 4 + ((i * 5) % (h - 8)), 1, 1, '#a87c42')
  // shadow on the wall
  rect(ctx, x + 1, y + h, w, 1, 'rgba(28,24,48,0.25)')
}

/** Notes pinned to the board (the most recent ones). */
export function drawBoardNotes(ctx: Ctx, colors: readonly string[]) {
  const x0 = NOTICE_BOARD.x1 * PX + 5
  const y0 = NOTICE_BOARD.y1 * PX + 5
  const max = Math.floor(((NOTICE_BOARD.x2 - NOTICE_BOARD.x1 + 1) * PX - 10) / 8)
  colors.slice(0, max).forEach((color, i) => {
    const x = x0 + i * 8
    const y = y0 + (i % 2)
    rect(ctx, x, y, 6, 5, color)
    rect(ctx, x + 1, y + 5, 6, 1, 'rgba(28,24,48,0.35)')
    rect(ctx, x + 1, y + 2, 4, 1, shade(color, -0.35))
    rect(ctx, x + 2, y - 1, 2, 1, '#e83a3a')
  })
}

/** Small note slip on top of the desk. */
export function drawDeskNotePaper(ctx: Ctx, desk: Desk) {
  const x = (desk.x - 1) * PX + 9
  const y = desk.deskY * PX + 5
  rect(ctx, x, y, 7, 6, OUTLINE)
  rect(ctx, x + 1, y + 1, 5, 4, '#fff4a0')
  rect(ctx, x + 2, y + 2, 3, 1, '#c8a040')
  rect(ctx, x + 5, y - 1, 2, 2, '#e83a3a')
}

function drawTile(ctx: Ctx, x: number, y: number) {
  const t = mapTileAt(x, y)
  const px = x * PX
  const py = y * PX
  if (t === ' ') return rect(ctx, px, py, 16, 16, '#0e0b1e')
  if (t === '#') return drawWall(ctx, px, py, x, y)
  if (t === '=') return drawDoor(ctx, px, py, x, y)
  drawFloor(ctx, FLOOR_CHARS.has(t) ? t : baseFloor(x, y), px, py, x, y)
  switch (t) {
    case 'c': return drawChair(ctx, px, py, x, y)
    case 'D': return drawDesk(ctx, px, py, x, y, 'D')
    case 'T': return drawDesk(ctx, px, py, x, y, 'T')
    case 'P': return paintRows(ctx, PLANT, PLANT_PAL, px, py)
    case 'S': return drawSofa(ctx, px, py, x, y)
    case 'K': return drawCounter(ctx, px, py, x, y)
    case 'B': return drawShelf(ctx, px, py, x, y)
    case 'V': return drawScreen(ctx, px, py, x, y)
    case 'H': return drawStairs(ctx, px, py, x, y)
    case 'X': return drawBunker(ctx, px, py, x, y)
    case 'N': return drawNet(ctx, px, py, x, y)
    case 'A': return drawGearRack(ctx, px, py, x, y)
  }
}

/** Edges of a multi-tile object (same character in neighbors = it continues). */
function edges(x: number, y: number, t: string) {
  const same = (dx: number, dy: number) => mapTileAt(x + dx, y + dy) === t
  return { l: !same(-1, 0), r: !same(1, 0), t: !same(0, -1), b: !same(0, 1) }
}

/** Stairs (2×2): wooden steps with handrails on the sides. */
function drawStairs(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const e = edges(x, y, 'H')
  rect(ctx, px, py, 16, 16, '#6a4a32')
  // steps: the higher up, the darker (gives the idea of climbing)
  const top = e.t
  for (let i = 0; i < 4; i++) {
    const sy = py + i * 4
    const light = shade('#c49a6c', (top ? -0.35 : 0) + i * 0.08)
    rect(ctx, px, sy, 16, 3, light)
    rect(ctx, px, sy + 3, 16, 1, shade(light, -0.4))
  }
  if (e.l) { rect(ctx, px, py, 2, 16, '#3a3a5e'); rect(ctx, px + 2, py, 1, 16, OUTLINE) }
  if (e.r) { rect(ctx, px + 14, py, 2, 16, '#3a3a5e'); rect(ctx, px + 13, py, 1, 16, OUTLINE) }
  if (e.t && e.l) rect(ctx, px + 3, py + 1, 3, 2, '#f8d030') // arrow
}

// ---------------------------------------------------------------- paintball

const BUNKER_COLORS = ['#e86a2a', '#3a7ae8', '#f8c030', '#e84a8a', '#9a4ae0']

/** Inflatable barricade: color per block (the top-left corner decides). */
function drawBunker(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const e = edges(x, y, 'X')
  let ax = x
  while (mapTileAt(ax - 1, y) === 'X') ax--
  let ay = y
  while (mapTileAt(ax, ay - 1) === 'X') ay--
  const color = BUNKER_COLORS[hash(ax, ay) % BUNKER_COLORS.length]!
  const top = e.t ? 3 : 0
  const bottom = e.b ? 2 : 0
  // shadow on the grass
  if (e.b) rect(ctx, px + (e.l ? 1 : 0), py + 14, 16 - (e.l ? 1 : 0), 2, 'rgba(20,40,20,0.35)')
  rect(ctx, px, py + top, 16, 16 - top - bottom, OUTLINE)
  const ix = px + (e.l ? 1 : 0)
  const iw = 16 - (e.l ? 1 : 0) - (e.r ? 1 : 0)
  const iy = py + top + (e.t ? 1 : 0)
  const ih = 16 - top - bottom - (e.t ? 1 : 0) - (e.b ? 1 : 0)
  rect(ctx, ix, iy, iw, ih, color)
  if (e.t) rect(ctx, ix, iy, iw, 2, shade(color, 0.35))
  if (e.b) rect(ctx, ix, iy + ih - 3, iw, 3, shade(color, -0.3))
  // white stripe and seam between the segments
  rect(ctx, ix, py + 7, iw, 2, '#f4f4f8')
  if (!e.l) rect(ctx, px, iy, 1, ih, shade(color, -0.2))
  if (e.l) rect(ctx, ix, iy + 2, 1, ih - 4, shade(color, 0.2))
}

/** Net fence around the field (horizontal on top, vertical on the side). */
function drawNet(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const N = (dx: number, dy: number) => mapTileAt(x + dx, y + dy) === 'N'
  const horiz = N(-1, 0) || N(1, 0)
  const vert = N(0, -1) || N(0, 1)
  const mesh = (x0: number, y0: number, w: number, h: number) => {
    for (let j = y0; j < y0 + h; j++) {
      for (let i = x0; i < x0 + w; i++) {
        if ((i + j) % 4 === 0 || (i - j + 64) % 4 === 0) rect(ctx, px + i, py + j, 1, 1, 'rgba(28,24,48,0.55)')
      }
    }
  }
  const post = (ox: number, oy: number, h: number) => {
    rect(ctx, px + ox, py + oy, 3, h, OUTLINE)
    rect(ctx, px + ox + 1, py + oy + 1, 1, h - 2, '#c8ccd8')
  }
  if (vert) {
    // top view: net strip with posts (and posts at the ends of the entrance)
    const top = horiz ? 8 : 0
    rect(ctx, px + 4, py + top, 8, 16 - top, 'rgba(58,154,72,0.35)')
    mesh(4, top, 8, 16 - top)
    rect(ctx, px + 4, py + top, 1, 16 - top, '#e8e8f0')
    rect(ctx, px + 11, py + top, 1, 16 - top, '#a8acc0')
    const cap = (oy: number) => {
      rect(ctx, px + 4, py + oy, 8, 5, OUTLINE)
      rect(ctx, px + 5, py + oy + 1, 6, 3, '#c8ccd8')
      rect(ctx, px + 5, py + oy + 1, 6, 1, '#f4f4f8')
    }
    if (horiz) post(6, 0, 16)
    else if (!N(0, -1)) cap(0)
    else if (!N(0, 1)) cap(11)
    else if (y % 2 === 0) cap(5)
  }
  if (horiz) {
    const e = edges(x, y, 'N')
    const x0 = vert ? 6 : 0
    mesh(x0, 3, 16 - x0, 11)
    rect(ctx, px + x0, py + 2, 16 - x0, 1, '#e8e8f0')
    rect(ctx, px + x0, py + 13, 16 - x0, 1, '#a8acc0')
    if (!vert && (e.l || x % 2 === 0)) post(0, 0, 16)
    if (e.r) post(13, 0, 16)
  }
}

/** Cabinet with masks and markers on the locker-room wall. */
function drawGearRack(ctx: Ctx, px: number, py: number, x: number, y: number) {
  const e = edges(x, y, 'A')
  rect(ctx, px, py, 16, 16, OUTLINE)
  rect(ctx, px + (e.l ? 1 : 0), py + 1, 16 - (e.l ? 1 : 0) - (e.r ? 1 : 0), 14, '#7a4a28')
  rect(ctx, px + (e.l ? 1 : 0), py + 7, 16 - (e.l ? 1 : 0) - (e.r ? 1 : 0), 1, '#a06a3a')
  const colors = ['#e86a2a', '#3a7ae8', '#38b048', '#e84a8a']
  // masks
  for (const mx of [3, 9]) {
    const c = colors[hash(x + mx, y) % colors.length]!
    rect(ctx, px + mx, py + 2, 4, 4, c)
    rect(ctx, px + mx, py + 3, 4, 1, '#2a2a36')
    rect(ctx, px + mx + 1, py + 5, 2, 1, shade(c, -0.3))
  }
  // marker
  const hopper = colors[hash(x, y + 1) % colors.length]!
  rect(ctx, px + 2, py + 10, 9, 2, '#50566e')
  rect(ctx, px + 11, py + 10, 3, 1, '#2a2a36')
  rect(ctx, px + 5, py + 8, 3, 2, hopper)
  rect(ctx, px + 4, py + 12, 2, 2, '#2a2a36')
}

/** Paint splat (on the floor, on a barricade or on someone who got hit). */
export function drawPaintSplat(ctx: Ctx, cx: number, cy: number, color: string, seed: number, size = 1) {
  const r = Math.max(1, Math.round(3 * size))
  let s = (seed * 9301 + 49297) % 233280
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280
  rect(ctx, cx - r, cy - r + 1, r * 2, r * 2 - 2, color)
  rect(ctx, cx - r + 1, cy - r, r * 2 - 2, r * 2, color)
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2
    const d = r + 1 + rnd() * 3 * size
    const ds = rnd() > 0.6 ? 2 : 1
    rect(ctx, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.8), ds, ds, color)
  }
  rect(ctx, cx - r + 1, cy - r + 1, Math.max(1, r - 1), 1, shade(color, 0.4))
}

/** Renders the whole map (in art pixels) once. */
export function renderOfficeMap(): HTMLCanvasElement {
  const [c, ctx] = canvas(MAP_W * PX, MAP_H * PX)
  // Draws row by row: objects that "rise" (coffee maker) go on top of the previous row
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) drawTile(ctx, x, y)
  }
  drawNoticeBoard(ctx)
  drawGuildBoard(ctx)
  drawRingRopes(ctx)
  return c
}

function pot(ctx: Ctx, px: number, py: number, color: string) {
  box(ctx, px + 4, py + 10, 8, 6, color, shade(color, 0.3))
  rect(ctx, px + 3, py + 10, 10, 2, OUTLINE)
  rect(ctx, px + 4, py + 11, 8, 1, shade(color, 0.15))
}

/** Pot next to the desk (0 = the map's default foliage). */
function drawPlant(ctx: Ctx, px: number, py: number, kind: number) {
  const leaf = '#3aa04a'
  const dark = '#22743a'
  const light = '#7ad05a'
  switch (kind) {
    case 0:
      paintRows(ctx, PLANT, PLANT_PAL, px, py)
      return
    case 1: // fern: broad drooping leaves
      pot(ctx, px, py, '#e8e8f0')
      box(ctx, px + 1, py + 5, 14, 5, leaf)
      box(ctx, px + 3, py + 2, 10, 5, '#4ab858', light)
      rect(ctx, px, py + 8, 2, 3, dark)
      rect(ctx, px + 14, py + 8, 2, 3, dark)
      rect(ctx, px + 5, py + 6, 1, 3, dark)
      rect(ctx, px + 10, py + 6, 1, 3, dark)
      return
    case 2: // cactus with arms and a flower
      pot(ctx, px, py, '#d0703a')
      box(ctx, px + 6, py + 1, 5, 10, '#4aa860', '#7ad08a')
      box(ctx, px + 2, py + 4, 4, 5, '#4aa860')
      box(ctx, px + 11, py + 3, 4, 5, '#4aa860')
      rect(ctx, px + 5, py + 7, 2, 2, '#4aa860')
      rect(ctx, px + 10, py + 6, 2, 2, '#4aa860')
      rect(ctx, px + 7, py, 3, 2, '#f06aa8')
      return
    case 3: // sunflower
      pot(ctx, px, py, '#3a62d8')
      rect(ctx, px + 7, py + 6, 2, 5, '#3a8a3a')
      box(ctx, px + 3, py + 7, 4, 3, leaf)
      box(ctx, px + 9, py + 8, 4, 3, leaf)
      box(ctx, px + 3, py, 10, 7, '#f8d030', '#fff0a0')
      box(ctx, px + 6, py + 2, 4, 3, '#7a4a2a')
      return
    case 4: // bonsai
      box(ctx, px + 2, py + 12, 12, 4, '#5a3a2a', '#7a5a42')
      rect(ctx, px + 7, py + 6, 2, 6, '#7a4a2a')
      rect(ctx, px + 5, py + 8, 2, 1, '#7a4a2a')
      box(ctx, px + 1, py + 3, 8, 4, dark, leaf)
      box(ctx, px + 7, py + 1, 8, 4, dark, leaf)
      return
    case 5: // flowers
      pot(ctx, px, py, '#f4f4f8')
      box(ctx, px + 2, py + 3, 12, 8, leaf, light)
      for (const [fx, fy, c] of [[4, 4, '#e83a5a'], [9, 5, '#f8d030'], [6, 7, '#f06aa8'], [11, 8, '#e83a5a'], [4, 8, '#f8d030']] as const) {
        rect(ctx, px + fx, py + fy, 2, 2, c)
      }
      return
    case 6: // palm tree
      pot(ctx, px, py, '#d0703a')
      rect(ctx, px + 7, py + 4, 2, 7, '#a87a4a')
      rect(ctx, px + 7, py + 6, 2, 1, '#7a5432')
      rect(ctx, px + 7, py + 8, 2, 1, '#7a5432')
      box(ctx, px + 3, py, 10, 3, leaf, light)
      box(ctx, px, py + 2, 7, 3, leaf)
      box(ctx, px + 9, py + 2, 7, 3, leaf)
      rect(ctx, px, py + 5, 2, 2, dark)
      rect(ctx, px + 14, py + 5, 2, 2, dark)
      return
    case 8: // succulents
      pot(ctx, px, py, '#c8ccd8')
      box(ctx, px + 1, py + 6, 6, 5, '#6ac0a0', '#a0e0c8')
      box(ctx, px + 9, py + 6, 6, 5, '#6ac0a0', '#a0e0c8')
      box(ctx, px + 5, py + 3, 6, 7, '#4aa880', '#8ad8b0')
      rect(ctx, px + 7, py + 5, 2, 2, '#e88aa8')
      rect(ctx, px + 3, py + 8, 2, 1, '#e88aa8')
      rect(ctx, px + 11, py + 8, 2, 1, '#e88aa8')
      return
    case 9: // monstera: large cut-out leaves
      rect(ctx, px + 7, py + 6, 1, 5, dark)
      rect(ctx, px + 9, py + 5, 1, 6, dark)
      box(ctx, px, py + 3, 9, 7, leaf, light)
      box(ctx, px + 7, py, 9, 7, leaf, light)
      rect(ctx, px + 2, py + 5, 1, 2, dark)
      rect(ctx, px + 5, py + 6, 2, 1, dark)
      rect(ctx, px + 10, py + 2, 1, 2, dark)
      rect(ctx, px + 13, py + 3, 2, 1, dark)
      pot(ctx, px, py, '#f4f4f8')
      return
    case 10: // lavender
      for (const [lx, top] of [[3, 3], [5, 1], [7, 2], [9, 0], [11, 2], [13, 3]] as const) {
        rect(ctx, px + lx, py + top + 3, 1, 8 - top, '#3a8a4a')
        rect(ctx, px + lx - 1, py + top, 2, 4, '#9a6ad0')
        rect(ctx, px + lx - 1, py + top, 1, 1, '#c8a0f0')
      }
      pot(ctx, px, py, '#d0703a')
      return
    case 11: // snake plant
      for (const [lx, top] of [[2, 4], [5, 0], [8, 2], [11, 1]] as const) {
        box(ctx, px + lx, py + top, 4, 12 - top, '#2e7a3e')
        rect(ctx, px + lx + 1, py + top + 2, 1, 8 - top, '#4aa058')
        rect(ctx, px + lx + 2, py + top + 1, 1, 9 - top, '#d8d050')
      }
      pot(ctx, px, py, '#2a2a36')
  }
}

/**
 * Desk shape (index into DESK_SHAPES), applied over the already-drawn top
 * on a 3-tile canvas. `top`/`front`: top/front edges are exposed
 * (in islands, the upper desk has no front and the lower one has no top edge).
 */
function shapeDesk(ctx: Ctx, shape: number, front: string, top: boolean, hasFront: boolean) {
  const W = PX * 3
  const B = PX - 1
  if (shape === 1) {
    // rounded corners
    const corner = (x: number, y: number, dx: number, dy: number) => {
      ctx.clearRect(x, y, 1, 1)
      ctx.clearRect(x + dx, y, 1, 1)
      ctx.clearRect(x, y + dy, 1, 1)
      rect(ctx, x + dx, y + dy, 1, 1, OUTLINE)
    }
    if (top) { corner(0, 0, 1, 1); corner(W - 1, 0, -1, 1) }
    if (hasFront) { corner(0, B, 1, -1); corner(W - 1, B, -1, -1) }
  }
  else if (shape === 2 && hasFront) {
    // drawer units at the ends and a leg gap in the middle
    for (const x of [0, W - PX]) {
      box(ctx, x + 2, 11, 12, 4, shade(front, 0.12))
      rect(ctx, x + 7, 12, 2, 1, shade(front, 0.5))
    }
    rect(ctx, PX + 2, 11, PX - 4, 4, shade(front, -0.45))
  }
  else if (shape === 3) {
    // industrial: metal edge and iron legs with the gap open
    const metal = '#4a4a58'
    const metalHi = '#7a7a8a'
    if (top) rect(ctx, 1, 1, W - 2, 1, metalHi)
    if (hasFront) {
      ctx.clearRect(0, 10, W, 6)
      box(ctx, 0, 10, W, 3, metal, metalHi)
      box(ctx, 1, 12, 3, 4, metal)
      box(ctx, W - 4, 12, 3, 4, metal)
      box(ctx, PX + 6, 12, 4, 2, metal)
    }
  }
  else if (shape === 4) {
    // LED strip on the exposed edge
    if (hasFront) rgbStrip(ctx, 1, B - 1, W - 2)
    else if (top) rgbStrip(ctx, 1, 1, W - 2)
  }
}

const claimedCache = new Map<string, HTMLCanvasElement>()

/**
 * Claimed desk with the owner's style: covers the desk's 3 tiles + the chair
 * strip (rug, chair, finish, monitor and decoration).
 */
export function renderClaimedDesk(desk: Desk, style: DeskStyle, ownerColor: string, locked = false): HTMLCanvasElement {
  const key = `${desk.id}|${JSON.stringify(style)}|${ownerColor}|${locked}`
  const cached = claimedCache.get(key)
  if (cached) return cached
  if (claimedCache.size > 300) claimedCache.clear()

  const topRow = Math.min(desk.y, desk.deskY)
  // 4 tiles wide: desk (3) + pot next to it
  const [c, ctx] = canvas(PX * 4, PX * 2)
  ctx.translate(-(desk.x - 1) * PX, -topRow * PX)
  const opts: DeskOpts = { style, ownerColor }
  for (let x = desk.x - 1; x <= desk.x + 1; x++) {
    const t = mapTileAt(x, desk.y)
    drawFloor(ctx, FLOOR_CHARS.has(t) ? t : baseFloor(x, desk.y), x * PX, desk.y * PX, x, desk.y)
  }
  drawDeskRug(ctx, (desk.x - 1) * PX, desk.y * PX, style.rug, style.rugShape, ownerColor)
  // Locked-desk rope sits on the outer edge of the area: behind the chair
  // when the edge is the top one, in front when it is the bottom one
  const ropeBehind = desk.deskY > desk.y
  if (locked && ropeBehind) drawDeskRope(ctx, desk)
  const chair = CHAIR_COLORS[style.chair] ?? CHAIR_COLORS[0]
  drawChair(ctx, desk.x * PX, desk.y * PX, desk.x, desk.y, { color: chair.color, accent: 'accent' in chair ? chair.accent : undefined, model: style.chairModel })
  if (locked && !ropeBehind) drawDeskRope(ctx, desk)
  // top on a separate canvas to cut out the shape; the floor shows through the cutouts
  const [top, tctx] = canvas(PX * 3, PX)
  for (let i = 0; i < 3; i++) {
    const x = desk.x - 1 + i
    drawFloor(ctx, baseFloor(x, desk.deskY), x * PX, desk.deskY * PX, x, desk.deskY)
    drawDesk(tctx, i * PX, 0, x, desk.deskY, 'D', opts, 'surface')
  }
  const finish = DESK_FINISHES[style.finish] ?? DESK_FINISHES[0]
  shapeDesk(tctx, style.shape, finish.front, mapTileAt(desk.x, desk.deskY - 1) !== 'D', mapTileAt(desk.x, desk.deskY + 1) !== 'D')
  ctx.drawImage(top, (desk.x - 1) * PX, desk.deskY * PX)
  for (let x = desk.x - 1; x <= desk.x + 1; x++) drawDesk(ctx, x * PX, desk.deskY * PX, x, desk.deskY, 'D', opts, 'items')
  const plantX = desk.x + 2
  if (mapTileAt(plantX, desk.deskY) === 'P') {
    drawFloor(ctx, baseFloor(plantX, desk.deskY), plantX * PX, desk.deskY * PX, plantX, desk.deskY)
    drawPlant(ctx, plantX * PX, desk.deskY * PX, style.plant)
  }
  claimedCache.set(key, c)
  return c
}

/** Locked desk: golden pillars with a red rope on the outer edge of the area. */
function drawDeskRope(ctx: Ctx, d: Desk) {
  const x = (d.x - 1) * PX
  const ropeY = d.deskY < d.y ? (d.y + 1) * PX - 4 : d.y * PX + 2
  for (let i = 2; i < PX * 3 - 2; i++) {
    const sag = Math.round(Math.sin((i / (PX * 3 - 4)) * Math.PI) * 2)
    rect(ctx, x + i, ropeY + sag, 1, 1, '#c0384a')
    rect(ctx, x + i, ropeY + sag + 1, 1, 1, '#801a2a')
  }
  for (const px of [x, x + PX * 3 - 3]) {
    rect(ctx, px, ropeY - 3, 3, 7, OUTLINE)
    rect(ctx, px + 1, ropeY - 2, 1, 5, '#e8b850')
  }
}

// ---------------------------------------------------------------- arena: effects

/** Impact star (POW/BAM) centered at (cx, cy), in art pixels. */
export function drawImpact(ctx: Ctx, cx: number, cy: number, size: number, outer: string, inner: string) {
  const s = Math.max(2, Math.round(size))
  rect(ctx, cx - s, cy - 1, s * 2, 2, outer)
  rect(ctx, cx - 1, cy - s, 2, s * 2, outer)
  const d = Math.round(s * 0.7)
  for (let i = -d; i <= d; i++) {
    rect(ctx, cx + i, cy + i, 1, 1, outer)
    rect(ctx, cx + i, cy - i, 1, 1, outer)
  }
  rect(ctx, cx - Math.ceil(s / 2), cy - Math.ceil(s / 2), Math.ceil(s / 2) * 2, Math.ceil(s / 2) * 2, inner)
}

/** Energy ball. */
export function drawEnergyBall(ctx: Ctx, cx: number, cy: number, t: number) {
  const r = 4 + (Math.floor(t / 60) % 2)
  rect(ctx, cx - r, cy - r + 2, r * 2, r * 2 - 4, '#3ad0f0')
  rect(ctx, cx - r + 2, cy - r, r * 2 - 4, r * 2, '#3ad0f0')
  rect(ctx, cx - 2, cy - 2, 4, 4, '#e8fcff')
}

/** Pixel ring (spin, defense). */
export function drawPixelRing(ctx: Ctx, cx: number, cy: number, r: number, color: string, dashed = false) {
  ctx.fillStyle = color
  const n = Math.max(16, Math.round(r * 6))
  for (let i = 0; i < n; i++) {
    if (dashed && i % 3 === 2) continue
    const a = (i / n) * Math.PI * 2
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.75), 1, 1)
  }
}
