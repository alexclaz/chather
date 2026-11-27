/**
 * Pixel-art pets that follow their owner around the office.
 *
 * Side-view sprites, facing LEFT (the right-facing one is mirrored). '.' = transparent.
 * The bottom row of each frame is the ground (feet), except for flying ones.
 * The names (species and breeds/colors) live in shared/utils/avatar.ts (PETS); index 0 is "no pet".
 */

type Rows = readonly string[]
type Marks = ReadonlyArray<readonly [x: number, y: number, c: string]>

export interface PetDef {
  /** Palette: k outline, a main color, A shadow, w belly/light, e eye, n nose, y beak/feet, r red, d spots. */
  pal: Record<string, string>
  stand: Rows
  /** Second standing frame (wags tail, blinks, pecks…). */
  idle: Rows
  /** How long (ms) each standing frame lasts: [stand, idle]. */
  idleCycle: [number, number]
  walk: [Rows, Rows]
  /** Flies following the owner (shadow on the ground, flaps wings). */
  fly?: [Rows, Rows]
  /** Flies even when the owner is standing still (bat). Without this, it lands. */
  alwaysFly?: boolean
  /** Walking speed (art pixels per ms). */
  amble: number
}

const K = '#1c1830'

/** Moves the pixels of a rectangle down (head pecking the ground, etc.). */
function shiftDown(rows: Rows, x0: number, x1: number, y1: number, dy: number): string[] {
  const grid = rows.map(r => [...r])
  for (let y = y1; y >= 0; y--) {
    for (let x = x0; x <= x1; x++) {
      const c = rows[y]![x]!
      grid[y]![x] = '.'
      if (c !== '.' && y + dy < grid.length) grid[y + dy]![x] = c
    }
  }
  return grid.map(r => r.join(''))
}

function withRows(base: Rows, replace: Record<number, string>): string[] {
  return base.map((r, i) => replace[i] ?? r)
}

/** Paints pixels on top (spots, mask…), without touching the outline or empty space. */
function marked(rows: Rows, marks: Marks): string[] {
  const grid = rows.map(r => [...r])
  for (const [x, y, c] of marks) {
    const cur = grid[y]?.[x]
    if (cur && cur !== '.' && cur !== 'k') grid[y]![x] = c
  }
  return grid.map(r => r.join(''))
}

/** Same shape with another palette (and optional markings on every frame). */
function variant(base: PetDef, pal: Record<string, string>, marks: Marks = []): PetDef {
  const m = (rows: Rows) => (marks.length ? marked(rows, marks) : rows)
  return {
    ...base,
    pal: { ...base.pal, ...pal },
    stand: m(base.stand),
    idle: m(base.idle),
    walk: [m(base.walk[0]), m(base.walk[1])],
    fly: base.fly && [m(base.fly[0]), m(base.fly[1])],
  }
}

/** Dog: wags its tail while standing; `idle`/`walk` replace only the indicated rows. */
function dog(stand: Rows, idle: Record<number, string>, walk: [Record<number, string>, Record<number, string>], pal: Record<string, string>): PetDef {
  return {
    pal: { k: K, e: K, n: '#2a1e22', ...pal },
    stand,
    idle: withRows(stand, idle),
    idleCycle: [220, 220],
    walk: [withRows(stand, walk[0]), withRows(stand, walk[1])],
    amble: 0.045,
  }
}

// ---------------------------------------------------------------- dogs

const MUTT = dog([
  '..kkk........',
  '.kaaAk.......',
  'kaeaAAk....k.',
  'kwaaAAk...kak',
  'nwwaAkkkkkak.',
  'kwwaaaaaaaak.',
  '.kwaaaaaaaAk.',
  '.kwwwwaaaaAk.',
  '..kAk...kAk..',
  '..kkk...kkk..',
], { 2: 'kaeaAAk......', 3: 'kwaaAAk....kk', 4: 'nwwaAkkkkkkak' }, [
  { 8: '.kAk.....kAk.', 9: '.kkk.....kkk.' },
  { 8: '...kAk.kAk...', 9: '...kkk.kkk...' },
], { a: '#c88a4a', A: '#94602e', w: '#f6e6c8' })

const DALMATIAN = variant(MUTT, { a: '#f8f8fc', A: '#c4c4d2', w: '#ffffff', d: '#26222e' },
  [[4, 1, 'd'], [4, 2, 'd'], [5, 2, 'd'], [4, 3, 'd'], [5, 3, 'd'], [2, 1, 'd'], [5, 5, 'd'], [8, 5, 'd'], [4, 6, 'd'], [7, 6, 'd'], [9, 7, 'd'], [10, 3, 'd']])

const LABRADOR = variant(MUTT, { a: '#4a4258', A: '#332d40', w: '#5a5268', e: '#c09058', n: '#0e0c14' })

const GOLDEN = variant(MUTT, { a: '#eab668', A: '#c48a3c', w: '#fae4b8' })

const HUSKY = dog([
  '.k..k........',
  'kakkak.......',
  'kaaaaak....k.',
  'kweaaak...kwk',
  'nwwwaakkkkak.',
  'kwwaaaaaaaak.',
  '.kwwaaaaaaAk.',
  '.kwwwwwwaaAk.',
  '..kwk...kwk..',
  '..kkk...kkk..',
], { 2: 'kaaaaak......', 3: 'kweaaak....kk', 4: 'nwwwaakkkkkwk' }, [
  { 8: '.kwk.....kwk.', 9: '.kkk.....kkk.' },
  { 8: '...kwk.kwk...', 9: '...kkk.kkk...' },
], { a: '#7a8296', A: '#5a6276', w: '#f4f4f8', e: '#4aa8f0' })

const DACHSHUND = dog([
  '..kkk..........',
  '.kaaAk.........',
  'kaeaAAk.......k',
  'nwaaAAkkkkkkkak',
  'kwwaaaaaaaaaak.',
  '.kwaaaaaaaaaAk.',
  '..kwwwwwaaaAk..',
  '..kAk....kAk...',
  '..kkk....kkk...',
], { 2: 'kaeaAAk........', 3: 'nwaaAAkkkkkkkkk', 4: 'kwwaaaaaaaaaaak' }, [
  { 7: '.kAk......kAk..', 8: '.kkk......kkk..' },
  { 7: '...kAk..kAk....', 8: '...kkk..kkk....' },
], { a: '#a8562c', A: '#783a1a', w: '#d08a58' })

const PUG = dog([
  '.kkkk.......',
  'kaaaAk......',
  'kaeaAk....kk',
  'kAaaak...kak',
  'kAAakkkkkkk.',
  '.kaaaaaaaak.',
  '.kaaaaaaaSk.',
  '..kSk..kSk..',
  '..kkk..kkk..',
], { 2: 'kaeaAk......', 3: 'kAaaak....kk', 4: 'kAAakkkkkkak' }, [
  { 7: '.kSk....kSk.', 8: '.kkk....kkk.' },
  { 7: '...kSkkSk...', 8: '...kkkkkk...' },
], { a: '#e8c890', A: '#3a2e34', S: '#c4a06a' })

const CORGI = dog([
  '.k..k.........',
  'kAkkAk........',
  'kaaaak........',
  'kweaak........',
  'nwwaakkkkkkkk.',
  'kwwaaaaaaaaaak',
  '.kwwaaaaaaaaAk',
  '.kwwwwwwaaaAk.',
  '..kwk....kwk..',
  '..kkk....kkk..',
], { 4: 'nwwaakkkkkkkkk', 5: 'kwwaaaaaaaaaAk' }, [
  { 8: '.kwk......kwk.', 9: '.kkk......kkk.' },
  { 8: '...kwk..kwk...', 9: '...kkk..kkk...' },
], { a: '#e88a3a', A: '#b8622a', w: '#fff4e4' })

// ---------------------------------------------------------------- cats

const CAT_STAND = [
  '.k..k.......',
  'kAkkAk....k.',
  'kaaaak...kak',
  'keaaak...kak',
  'nwaaakkkkak.',
  'kwwaaaaaaak.',
  '.kwaaAaAaak.',
  '.kwwwaaaaAk.',
  '.kAk...kAk..',
  '.kkk...kkk..',
]

const ORANGE_CAT: PetDef = {
  pal: { k: K, a: '#f0a050', A: '#c4742c', w: '#fff2dc', e: '#3a8a3a', n: '#e87890' },
  stand: CAT_STAND,
  idle: withRows(CAT_STAND, { 3: 'kAaaak...kak' }),
  idleCycle: [2600, 160],
  walk: [
    withRows(CAT_STAND, { 8: 'kAk.....kAk.', 9: 'kkk.....kkk.' }),
    withRows(CAT_STAND, { 8: '..kAk.kAk...', 9: '..kkk.kkk...' }),
  ],
  amble: 0.03,
}
/** Plain cats: without the orange cat's stripes. */
const NO_STRIPES: Marks = [[5, 6, 'a'], [7, 6, 'a']]

const CATS = [
  ORANGE_CAT,
  variant(ORANGE_CAT, { a: '#3a3446', A: '#26222e', w: '#4a4458', e: '#f0d030', n: '#e87890' }, NO_STRIPES),
  variant(ORANGE_CAT, { a: '#8a8a9c', A: '#64647a', w: '#dcdce4', e: '#f0c040' }),
  variant(ORANGE_CAT, { a: '#f6f6fa', A: '#c8c8d6', w: '#ffffff', e: '#4a8ae8', n: '#f0a0b0' }, NO_STRIPES),
  variant(ORANGE_CAT, { a: '#2e2a36', A: '#1e1a24', w: '#f4f4f8', e: '#f0c040' }, NO_STRIPES),
  variant(ORANGE_CAT, { a: '#f2e2c6', A: '#6a4a3a', w: '#faf2e2', e: '#4a8ae8', n: '#6a4a3a' }, NO_STRIPES),
]

// ---------------------------------------------------------------- duck

const DUCK_STAND = [
  '..kkk.......',
  '.kaaak......',
  '.kaeak......',
  'kyyaak....k.',
  '.kkaak...kak',
  '..kaakkkkaak',
  '.kaaaaaAaaak',
  '.kaaaaAAAak.',
  '..kaaaaaak..',
  '...yy..yy...',
]

const DUCK: PetDef = {
  pal: { k: K, a: '#f8d850', A: '#d8a828', e: K, y: '#f08a20' },
  stand: DUCK_STAND,
  idle: withRows(DUCK_STAND, { 6: '.kaaaaAAAAak', 7: '.kaaaaaAAak.' }),
  idleCycle: [1600, 500],
  walk: [
    withRows(DUCK_STAND, { 9: '..yy....yy..' }),
    withRows(DUCK_STAND, { 9: '....yy.yy...' }),
  ],
  amble: 0.028,
}

// ---------------------------------------------------------------- chicken

const HEN_STAND = [
  '..rr........',
  '.krrk.......',
  '.kwwwk......',
  '.kwewk......',
  'kyywwk....k.',
  '.krwwk...kwk',
  '..kwwkkkkwwk',
  '.kwwwwwWwwwk',
  '.kwwwwWWWwk.',
  '..kwwwwwwk..',
  '...y...y....',
  '..yy..yy....',
]

const HEN: PetDef = {
  pal: { k: K, w: '#f8f6f0', W: '#c8c4d0', e: K, y: '#f0a020', r: '#e0303a' },
  stand: HEN_STAND,
  idle: shiftDown(HEN_STAND, 0, 5, 5, 3),
  idleCycle: [900, 350],
  walk: [
    withRows(HEN_STAND, { 10: '..y.....y...', 11: '.yy....yy...' }),
    withRows(HEN_STAND, { 10: '....y.y.....', 11: '...yy.yy....' }),
  ],
  amble: 0.035,
}

// ---------------------------------------------------------------- small birds

const BIRD_STAND = [
  '..kkk....',
  '.kaaak...',
  'ykeaak...',
  '.kaaaakk.',
  '.kwaAAAak',
  '..kwwAAk.',
  '...kkkk..',
  '....y.y..',
]

const BLUE_BIRD: PetDef = {
  pal: { k: K, a: '#4a9ae8', A: '#2a62b0', w: '#f4f0e0', e: K, y: '#f0a020' },
  stand: BIRD_STAND,
  idle: shiftDown(BIRD_STAND, 0, 5, 3, 1),
  idleCycle: [1400, 260],
  walk: [BIRD_STAND, BIRD_STAND],
  fly: [
    [
      '.....kk...',
      '....kAAk..',
      '.kk.kAk...',
      'kaak.kAkkk',
      'yeaaaaaaAk',
      '.kwwaaAkk.',
      '..kkkkk...',
    ],
    [
      '..........',
      '..........',
      '.kk.......',
      'kaakkkkkkk',
      'yeaaAAaaAk',
      '.kwwkAAkk.',
      '..kkkkAk..',
    ],
  ],
  amble: 0.03,
}

const BIRDS = [
  BLUE_BIRD,
  variant(BLUE_BIRD, { a: '#e04048', A: '#a02830', w: '#f0d0c4' }),
  variant(BLUE_BIRD, { a: '#f8d838', A: '#d8a820', w: '#fff6c8', y: '#f08a20' }),
  variant(BLUE_BIRD, { a: '#58c058', A: '#2a8a3a', w: '#f0f080' }),
  variant(BLUE_BIRD, { a: '#f088b8', A: '#c85a90', w: '#fff0f6' }),
]

// ---------------------------------------------------------------- bat

const BAT_UP = [
  'k....k.k....k',
  'kk..kakak..kk',
  'kAk.krark.kAk',
  '.kAkkaaakkAk.',
  '.kAAAaaaAAAk.',
  '..kkkAaAkkk..',
  '.....kAk.....',
]
const BAT_DOWN = [
  '.....k.k.....',
  '....kakak....',
  '....krark....',
  '..kkkaaakkk..',
  '.kAAAaaaAAAk.',
  'kAAkkAaAkkAAk',
  'kk...kAk...kk',
]

const BAT: PetDef = {
  pal: { k: K, a: '#5a4a7a', A: '#3a2e56', r: '#f04a5a' },
  stand: BAT_UP,
  idle: BAT_DOWN,
  idleCycle: [140, 140],
  walk: [BAT_UP, BAT_DOWN],
  fly: [BAT_UP, BAT_DOWN],
  alwaysFly: true,
  amble: 0.05,
}

/**
 * Index = PETS in shared/utils/avatar.ts (0 = no pet); each species lists its
 * variations in the same order as PETS[i].styles.
 */
const PET_VARIANTS: ReadonlyArray<readonly PetDef[]> = [
  [],
  [MUTT, DALMATIAN, LABRADOR, GOLDEN, HUSKY, DACHSHUND, PUG, CORGI],
  CATS,
  [DUCK],
  [HEN],
  BIRDS,
  [BAT],
]

if (import.meta.dev && PET_VARIANTS.some((v, i) => v.length !== (i ? Math.max(1, PETS[i]?.styles.length ?? 0) : 0))) {
  console.error('[pets] PETS (shared/utils/avatar.ts) does not match the drawn variations')
}

/** Pet drawing (an invalid variation falls back to the first). */
export function petDef(kind: number, style = 0): PetDef | null {
  const list = PET_VARIANTS[kind]
  return list?.[style] ?? list?.[0] ?? null
}

// ---------------------------------------------------------------- drawing

const petCache = new Map<string, HTMLCanvasElement>()

/** Sprite of one frame, facing left (or mirrored to face right). */
export function petSprite(kind: number, style: number, rows: Rows, right: boolean): HTMLCanvasElement {
  const key = `${kind}.${style}|${rows.join('/')}|${right ? 1 : 0}`
  const cached = petCache.get(key)
  if (cached) return cached
  const pal = petDef(kind, style)!.pal
  const w = Math.max(...rows.map(r => r.length))
  const c = document.createElement('canvas')
  c.width = w
  c.height = rows.length
  const ctx = c.getContext('2d')!
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]!]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(right ? w - 1 - x : x, y, 1, 1)
    }
  })
  petCache.set(key, c)
  return c
}

/** For validation: every frame of every variation. */
export function allPetFrames(): Array<{ name: string, kind: number, style: number, rows: Rows }> {
  const out: Array<{ name: string, kind: number, style: number, rows: Rows }> = []
  PET_VARIANTS.forEach((list, kind) => list.forEach((d, style) => {
    const add = (f: string, rows: Rows) => out.push({ name: `${kind}.${style}.${f}`, kind, style, rows })
    add('stand', d.stand)
    add('idle', d.idle)
    add('walk0', d.walk[0])
    add('walk1', d.walk[1])
    if (d.fly) add('fly0', d.fly[0])
  }))
  return out
}
