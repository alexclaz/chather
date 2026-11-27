/**
 * 16×24 characters assembled from pixel-art layers:
 * cape (behind) → body/outfit → legs → head → hair → cape (from behind) → costume → accessory.
 *
 * Rows of 16 chars ('.' = keeps what is underneath). Rows of 8 chars are
 * mirrored (symmetric front/back sprites). The left side is drawn;
 * the right side is the mirror.
 */

import type { MessageKey } from '#shared/i18n'

export const CHAR_W = 16
export const CHAR_H = 24

export interface AvatarLook {
  color: string
  hair: number
  skin: number
  hairStyle?: number
  outfit?: number
  accessory?: number
  /** Pet that follows the character (drawn separately, in app/utils/pets.ts). */
  pet?: number
  /** Pet breed/color. */
  petStyle?: number
}

type Rows = readonly string[]
interface Layer {
  y: number
  down: Rows
  up: Rows
  side: Rows
}

const mirror = (row: string) => (row.length === 8 ? row + [...row].reverse().join('') : row)
const flip = (row: string) => [...row].reverse().join('')
const sym = (rows: string[]) => rows.map(mirror)
const layer = (y: number, down: string[], up: string[], side: string[]): Layer => ({ y, down: sym(down), up: sym(up), side })
const same = (y: number, front: string[], side: string[]): Layer => layer(y, front, front, side)
const EMPTY: Layer = { y: 0, down: [], up: [], side: [] }

// ---------------------------------------------------------------- head (bald) and legs

const HEAD = layer(4,
  ['........', '.....kkk', '....ksss', '...kssss', '..ksssss', '..ksssss', '..ksssss', '..ksssss', '..ksskss', '..ksskss', '...ksrss', '....ksss'],
  ['........', '.....kkk', '....ksss', '...kssss', '..ksssss', '..ksssss', '..ksssss', '..ksssss', '..ksssss', '..ksssss', '...kssss', '....ksss'],
  ['................', '.....kkkkkk.....', '....kssssssk....', '...kssssssssk...', '..kssssssssssk..', '..kssssssssssk..',
    '..kssssssssssk..', '..kssssssssssk..', '..kskssssssssk..', '..kskssssssssk..', '..ksrsssssssk...', '...ksssssssk....'],
)

interface Legs { front: [Rows, Rows], side: [Rows, Rows] }

const PANTS: Legs = {
  front: [
    ['...kppppppppk...', '...kppk..kppk...', '...kook..kook...', '....kk....kk....'],
    ['...kppppppppk...', '...kppk..kook...', '...kook...kk....', '....kk..........'],
  ],
  side: [
    ['....kppppppk....', '....kppkppk.....', '....kookook.....', '....kkk.kkk.....'],
    ['....kppppppk....', '...kppk.kppk....', '..kook...kook...', '..kkk.....kkk...'],
  ],
}

const SKIRT: Legs = {
  front: [
    ['...kcccccccck...', '..kCccccccccCk..', '....ksk..ksk....', '....kok..kok....'],
    ['...kcccccccck...', '..kCccccccccCk..', '....ksk..kok....', '....kok.........'],
  ],
  side: [
    ['....kcccccck....', '...kCcccccCk....', '.....ksksk......', '.....kokok......'],
    ['....kcccccck....', '...kCcccccCk....', '....ksk.ksk.....', '...kok...kok....'],
  ],
}

const ROBE_FRONT = ['...kcccccccck...', '..kccccyccccck..', '..kCCCCCCCCCCk..', '...kkkkkkkkkk...']
const ROBE_SIDE = ['....kcccccck....', '...kcccccccck...', '...kCCCCCCCCk...', '...kkkkkkkkkk...']
const ROBE: Legs = { front: [ROBE_FRONT, ROBE_FRONT], side: [ROBE_SIDE, ROBE_SIDE] }

const SHORTS: Legs = {
  front: [
    ['...kppppppppk...', '...kssk..kssk...', '...kook..kook...', '....kk....kk....'],
    ['...kppppppppk...', '...kssk..kook...', '...kook...kk....', '....kk..........'],
  ],
  side: [
    ['....kppppppk....', '....ksskssk.....', '....kookook.....', '....kkk.kkk.....'],
    ['....kppppppk....', '...kssk.kssk....', '..kook...kook...', '..kkk.....kkk...'],
  ],
}

/** Trousers with the lab coat hem on top. */
const COAT: Legs = {
  front: [
    ['...kwppppppwk...', ...PANTS.front[0].slice(1)],
    ['...kwppppppwk...', ...PANTS.front[1].slice(1)],
  ],
  side: PANTS.side,
}

const WITCH_FRONT = ['...knnnnnnnnk...', '..knnnnnnnnnnk..', '..kNnNnnnnNnNk..', '...kkkkkkkkkk...']
const WITCH_SIDE = ['....knnnnnnk....', '...knnnnnnnnk...', '...kNnNnnNnNk...', '...kkkkkkkkkk...']
const WITCH_ROBE: Legs = { front: [WITCH_FRONT, WITCH_FRONT], side: [WITCH_SIDE, WITCH_SIDE] }

const SHEET_FRONT = ['kwWwwwwwwwwwwWwk', 'kwWwwwwwwwwwwWwk', 'kwwkkwwkkwwkkwwk', '.kk..kk..kk..kk.']
const SHEET_SIDE = ['.kwwwwwwwwWwwk..', '.kwwwwwwwwWwwk..', '.kwkkwwkkwwkkwk.', '..k..kk..kk..k..']
const SHEET: Legs = { front: [SHEET_FRONT, SHEET_FRONT], side: [SHEET_SIDE, SHEET_SIDE] }

const BONES: Legs = {
  front: [
    ['...knnwwwwnnk...', '...kwnk..knwk...', '...kwnk..knwk...', '....kk....kk....'],
    ['...knnwwwwnnk...', '...kwnk..knwk...', '...kwnk...kk....', '....kk..........'],
  ],
  side: [
    ['....knnwwnnk....', '....kwnkwnk.....', '....kwnkwnk.....', '....kkk.kkk.....'],
    ['....knnwwnnk....', '...kwnk.kwnk....', '..kwnk...kwnk...', '..kkk.....kkk...'],
  ],
}

// ---------------------------------------------------------------- hair

const SHORT_SIDE = ['................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..',
  '......hhhhhhh...', '.......hhhhhh...', '........hhhhh...', '........hHhhh...', '........hhhh....', '.........hh.....']
const SHORT_UP = ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khHhhh', '...kHHhh']

/** i18n key for the name of an avatar editor option (e.g. `office.hair.curto`). */
function optionKey(kind: 'hair' | 'outfit' | 'acc', name: string): MessageKey {
  return `office.${kind}.${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}` as MessageKey
}

const HAIR_RAW: ReadonlyArray<{ name: string, layer: Layer }> = [
  {
    name: 'Curto',
    layer: layer(4, ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khhhhh', '...h...h', '...h....', '...h....', '...h....'], SHORT_UP, SHORT_SIDE),
  },
  {
    name: 'Longo',
    layer: layer(4,
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khh...h', '.khh....', '.khh....', '.khh....', '.kh.....', '.kh.....', '.kh.....', '.kk.....'],
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khHhhhh', '.khHhhhh', '.khHHhhh', '..kkkkkk'],
      [...SHORT_SIDE.slice(0, 6), '......hhhhhhhk..', '.......hhhhhhk..', '........hhhhhk..', '........hHhhhk..', '........hhhhhk..', '........hhhhhk..', '.........hhhhk..', '.........kkkk...'],
    ),
  },
  {
    name: 'Espetado',
    layer: layer(4,
      ['....k.k.', '...khkhk', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '...h.h.h', '...h....', '...h....'],
      ['....k.k.', '...khkhk', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khHhhh', '...kHHhh'],
      ['.....k.k.k......', '....khkhkhk.....', '...khhhhhhhk....', '..khhhhhhhhhk...', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', ...SHORT_SIDE.slice(6)],
    ),
  },
  {
    name: 'Coque',
    layer: layer(1,
      ['......kk', '.....khh', '.....khh', '......kk', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khhhhh', '...h...h', '...h....', '...h....', '...h....'],
      ['......kk', '.....khh', '.....khH', '......kk', ...SHORT_UP.slice(1)],
      ['.........kk.....', '........khhk....', '........khhk....', '.........kk.....', ...SHORT_SIDE.slice(1)],
    ),
  },
  { name: 'Careca', layer: EMPTY },
  {
    name: 'Moicano',
    layer: same(2, ['......kk', '......kh', '......kh', '......kh', '......kh', '......kh', '......kk'],
      ['.....kkkkk......', '....khhhhhk.....', '....khhhhhhk....', '....khhhhhhhk...', '....kkkkkkkkk...']),
  },
  {
    name: 'Black power',
    layer: layer(2,
      ['....kkkk', '...khhhh', '..khhhhh', '.khhHhhh', '.khhhhhh', 'khhhhhhh', 'khhHhhhh', 'khhhhhhh', 'khhhssss', '.khh....', '.kh.....'],
      ['....kkkk', '...khhhh', '..khhhhh', '.khhHhhh', '.khhhhhh', 'khhhhhhh', 'khhHhhhh', 'khhhhhhh', 'khhhhhhh', '.khhhhhh', '..kHhhhh', '...kHHhh'],
      ['....kkkkkk......', '...khhhhhhk.....', '..khhhhhhhhk....', '.khhhhhhhhhhk...', '.khhhhhhhhhhhk..', 'khhhhhhhhhhhhhk.', 'khhhhhhhhhhhhhk.',
        'khhhhhhhhhhhhhk.', 'kh....hhhhhhhhk.', '.k.....hhhhhhhk.', '........hhhhhhk.', '........hhhhhk..', '.........hhhk...'],
    ),
  },
  {
    name: 'Chanel',
    layer: layer(4,
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khhhhhh', '.khh....', '.khh....', '.khh....', '.khH....', '..kk....'],
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khHhhhh', '.khHHhhh', '..kkkkkk'],
      [...SHORT_SIDE.slice(0, 5), '..khhhhhhhhhhhk.', '..khhhhhhhhhhhk.', '......hhhhhhhhk.', '.......hhhhhhhk.', '.......hhhhhhhk.', '.......hHhhhhhk.', '........kkkkkk..'],
    ),
  },
  {
    name: 'Rabo de cavalo',
    layer: layer(4,
      ['..........kkk...', '.....kkkkkkhhk..', '....khhhhhhkhhk.', '...khhhhhhhhkhk.', '..khhhhhhhhhhkhk', '..khhhhhhhhhhkhk',
        '...h...hh...hkhk', '...h........hkhk', '...h........hkhk', '...h........hkHk', '..............k.'],
      ['................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..', '..khhhhRRhhhhk..', '..khhhhhhhhhhk..',
        '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..khHhhhhhhHhk..', '...kHHhhhhHHk...', '......khhk......', '......khhk......', '......kHhk......', '.......kk.......'],
      ['................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhkk..', '..khhhhhhhhhRhk.', '..khhhhhhhhhRhhk',
        '......hhhhhhkhhk', '.......hhhhhkhhk', '........hhhhkhhk', '........hHhhkhHk', '........hhhh.khk', '.............kk.'],
    ),
  },
  {
    name: 'Maria-chiquinha',
    layer: layer(4,
      ['........', '.....kkk', '....khhH', '...khhhH', '.kkhhhhh', 'khhRhhhh', 'khhRh..h', 'khhk....', 'khhk....', 'khHk....', '.kHk....', '..k.....'],
      ['........', '.....kkk', '....khhH', '...khhhH', '.kkhhhhH', 'khhRhhhH', 'khhRhhhH', 'khhkhhhH', 'khhkhhhh', 'khHkhHhh', '.kHkkHHh', '..k.....'],
      ['................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhkk.', '..khhhhhhhhhRhhk',
        '......hhhhhhRhhk', '.......hhhhhkhhk', '........hhhhkhhk', '........hHhhkHhk', '........hhhh.kHk', '..............k.'],
    ),
  },
  {
    name: 'Ondulado',
    layer: layer(4,
      ['........', '.....kkk', '....khhH', '...khhhH', '..khhhhh', '.khhhhhh', '.khhh...', 'khhh....', 'khhh....', '.khh....', '.khh....',
        'khHh....', 'khhk....', '.kHk....', 'khk.....', '.k......'],
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khhhhhh', 'khhhhhhh', 'khhHhhhh', '.khhhHhh', '.khHhhhh',
        'khhhhHhh', 'khHhhhhh', '.khhHhhH', '.kHhkhHh', '..kk.kkk'],
      [...SHORT_SIDE.slice(0, 5), '..khhhhhhhhhhhk.', '......hhhhhhhhk.', '.......hhhhhhhhk', '........hhhhhhhk', '........hHhhhhk.', '.......hhhhHhhk.',
        '.......hhHhhhhhk', '........hhhhHhhk', '........khHhhhk.', '.........khhkhk.', '..........k..k..'],
    ),
  },
  {
    name: 'Tranças',
    layer: layer(4,
      ['........', '.....kkk', '....khhH', '...khhhH', '..khhhhh', '..khhhhh', '.khh...h', '.khH....', '.kHh....', '.khH....', '.kHh....',
        '.khH....', '.kHh....', '.khH....', '.kRk....', '.khk....', '..k.....'],
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khHhhh', '..khkHHh',
        '..kHk...', '..khk...', '..kHk...', '..khk...', '..kRk...', '...k....'],
      [...SHORT_SIDE.slice(0, 8), '........hhhhhk..', '........hHhhhk..', '........hhhhk...', '.........khHk...', '.........kHhk...',
        '.........khHk...', '.........kRk....', '..........k.....'],
    ),
  },
  {
    name: 'Coques',
    layer: layer(1,
      ['........', '..kkk...', '.khhhk..', '.khhHk..', '.khHHkkk', '..kkkhhh', '...khhhh', '..khhhhh', '..khhhhh', '...h..hh', '...h....', '...h....', '...h....'],
      ['........', '..kkk...', '.khhhk..', '.khhHk..', '.khHHkkk', '..kkkhhh', '...khhhh', '..khhhhh', '..khhhhh', '..khhhhh', '..khhhhh',
        '..khhhhh', '..khHhhh', '...kHHhh'],
      ['................', '.......kkk......', '......khhhk.....', '......khhHk.....', '.....kkHHHkk....', ...SHORT_SIDE.slice(2)],
    ),
  },
  {
    name: 'Franja longa',
    layer: layer(4,
      ['................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..', '.khhhhhhhhhhhhk.', '.khhhhhhhhh..hk.',
        '.khhhhh.....hhk.', '.khh........hhk.', '.khh........hhk.', '.khh........hhk.', '.khH........Hhk.', '.khH........Hhk.', '.kHh........hHk.', '..kk........kk..'],
      ['........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khhhhhh', '.khHhhhh', '.khHhhhh', '.khHHhhh', '.khhHHhh', '..kkkkkk'],
      [...SHORT_SIDE.slice(0, 6), '...hhhhhhhhhhhk.', '.......hhhhhhhk.', '........hhhhhk..', '........hHhhhk..', '........hhhhhk..', '........hhhhhk..',
        '.........hhhhk..', '.........hHhhk..', '.........kkkk...'],
    ),
  },
]

/** `labelKey`: displayed name (translated by the component with `t`); `name` remains the stable identifier. */
export const HAIR_STYLES = HAIR_RAW.map(x => ({ ...x, labelKey: optionKey('hair', x.name) }))

// ---------------------------------------------------------------- outfits and costumes

interface Outfit {
  name: string
  costume?: boolean
  body: Layer
  legs?: Legs
  pal?: Record<string, string>
  /** Head layer of the costume (mask, helmet, hat…). */
  head?: Layer
  hidesHair?: boolean
  /** Already includes a hat: hides head accessories. */
  hat?: boolean
  /** Only the `head` layer (no body, legs, hair or accessories); bobs while walking. */
  solo?: boolean
  cape?: boolean
  /** Letters painted with the chosen color: value > 0 darkens, < 0 lightens. */
  tint?: Record<string, number>
}

const TEE_FRONT = ['...kkccc', '..kcCccc', '..kcCccc', '..ksCCCC']
const TEE_SIDE = ['....kcccccck....', '....kcCcccck....', '....kcCcccck....', '....ksCCCCCk....']

const NINJA_HEAD = layer(4,
  ['........', '.....kkk', '....knnn', '...knnnn', '..knnnnn', '..knnnnn', '..kccccc', '..knnnnn', '..knskss', '..knskss', '...knnnn', '....knnn'],
  ['........', '.....kkk', '....knnn', '...knnnn', '..knnnnn', '..knnnnn', '..kccccc', '..knnnnn', '..knnnnn', '..knNnnn', '...knNnn', '....knnn'],
  ['................', '.....kkkkkk.....', '....knnnnnnk....', '...knnnnnnnnk...', '..knnnnnnnnnnk..', '..knnnnnnnnnnk..',
    '..kcccccccccckc.', '..knnnnnnnnnnkc.', '..ksksnnnnnnnk..', '..ksksnnnnnnnk..', '..knnnnnnnnnk...', '...knnnnnnnk....'],
)

const HELMET = layer(4,
  ['....kkkk', '...kwwww', '..kwwwww', '.kwwvvvv', '.kwvvvvv', '.kwvVvvv', '.kwvvvvv', '.kwvvvvv', '.kwwvvvv', '.kwwwwww', '..kwwwww', '...kkkkk', '....kwww'],
  ['....kkkk', '...kwwww', '..kwwwww', '.kwwwwww', '.kwwwwww', '.kwWwwww', '.kwWwwww', '.kwWwwww', '.kwWwwww', '.kwwwwww', '..kwwwww', '...kkkkk', '....kwww'],
  ['.....kkkkk......', '....kwwwwwk.....', '...kwwwwwwwk....', '..kvvvvwwwwwk...', '.kvvvvvwwwwwwk..', '.kvVvvvwwwwwwk..', '.kvvvvvwwwwwwk..',
    '.kvvvvvwwwwwwk..', '..kvvvvwwwwwk...', '..kwwwwwwwwwk...', '...kwwwwwwwk....', '....kkkkkkk.....', '....kwwwwwk.....'],
)

const WIZARD_HAT = layer(0,
  ['.......k', '......kc', '......kc', '.....kcc', '.....kcy', '....kccc', '....kccc', '...kcccc', '.kcccccc', 'kkkkkkkk'],
  ['.......k', '......kc', '......kc', '.....kcc', '.....kcc', '....kccc', '....kccc', '...kcccc', '.kcccccc', 'kkkkkkkk'],
  ['.........k......', '........kck.....', '........kck.....', '.......kcck.....', '......kcyck.....', '.....kcccck.....',
    '....kcccccck....', '...kcccccccck...', '.kcccccccccccck.', 'kkkkkkkkkkkkkkkk'],
)

const ROBOT_HEAD = layer(2,
  ['......kc', '.......k', '..kkkkkk', '..kggggg', '..kggggg', '..kgkkkk', '..kgkcck', '..kgkkkk', '..kggggg', '..kgkgkg', '..kggggg', '..kkkkkk', '....kGGG', '....kGGG'],
  ['......kc', '.......k', '..kkkkkk', '..kggggg', '..kggggg', '..kggggg', '..kgGggg', '..kggggg', '..kggggg', '..kgGggg', '..kggggg', '..kkkkkk', '....kGGG', '....kGGG'],
  ['......kc........', '.......k........', '...kkkkkkkkk....', '...kgggggggk....', '...kgggggggk....', '...kkkgggggk....', '...kcckggggk....',
    '...kkkgggggk....', '...kgggggggk....', '...kgkgggggk....', '...kgggggggk....', '...kkkkkkkkk....', '.....kGGGk......', '.....kGGGk......'],
)

const FOREST_CAP = layer(4,
  ['........', '.....kkk', '....keee', '...keeee', '..keeeee', '..kEEEEE'],
  ['........', '.....kkk', '....keee', '...keeee', '..keeeee', '..keeeee', '...keeee', '....keee', '.....kee', '......ke'],
  ['................', '.....kkkkk......', '....keeeeek.....', '...keeeeeeekk...', '..keeeeeeeeeek..', '..kEEEEEEeeeeek.', '.........keeek..', '..........keek..', '...........kk...'],
)

const BOMBER_HEAD = layer(1,
  ['......kk', '.....kbb', '......kk', '....kkkk', '...kwwww', '..kwwwww', '..kwwwww', '..kwnnnn', '..kwnwnn', '..kwnwnn', '..kwnnnn', '..kwwwww', '..kwwwww', '...kwwww', '....kkkk'],
  ['......kk', '.....kbb', '......kk', '....kkkk', '...kwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwWwww', '..kwWwww', '..kwwwww', '..kwwwww', '...kwwww', '....kkkk'],
  ['.......kk.......', '......kbbk......', '.......kk.......', '.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..',
    '..knnnnwwwwwwk..', '..knwnnwwwwwwk..', '..knwnnwwwwwwk..', '..knnnnwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwk...', '...kkkkkkkkk....'],
)

const PLUMBER_CAP = layer(4,
  ['........', '.....kkk', '....kccc', '...kcccw', '..kccccc', '.kCCCCCC', '........', '........', '........', '........', '...kHHHH'],
  ['........', '.....kkk', '....kccc', '...kcccc', '..kccccc', '..kCCCCC'],
  ['................', '.....kkkkkk.....', '....kccwcccck...', '...kccccccccck..', '..kccccccccccck.', 'kkkCCCCCCCCCCk..', '................', '................', '................', '................', '.kHHHk..........'],
)

const PIRATE_HAT = layer(3,
  ['....kkkkkkkk....', '...knnnnnnnnk...', '..knnnnwwnnnnk..', '.knnnnnwwnnnnnk.', 'knnnnnnnnnnnnnnk', 'kNNNNNNNNNNNNNNk', '.kkkkkkkkkkkkkk.',
    '.......k........', '......k.........', '....kkk.........', '....kkk.........'],
  ['....kkkk', '...knnnn', '..knnnnn', '.knnnnnn', 'knnnnnnn', 'kNNNNNNN', '.kkkkkkk'],
  ['....kkkkkk......', '...knnnnnnk.....', '..knnwnnnnnk....', '.knnnnnnnnnnk...', 'knnnnnnnnnnnnk..', 'kNNNNNNNNNNNNNk.', '.kkkkkkkkkkkkk..',
    '......k.........', '.....k..........', '...kkk..........', '...kkk..........'],
)

const FANGS = layer(15, ['.......w'], [], ['...w............'])

const CHEF_HAT = layer(0,
  ['....kkkk', '..kkwwww', '.kwwwwww', '.kwwwWww', '.kwwwwww', '..kwwwww', '..kWWWWW', '..kkkkkk'],
  ['....kkkk', '..kkwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '..kwwwww', '..kWWWWW', '..kkkkkk'],
  ['.....kkkkk......', '...kkwwwwwkk....', '..kwwwwwwwwwk...', '..kwwwWwwwwwk...', '..kwwwwwwwwwk...', '...kwwwwwwwk....', '..kWWWWWWWWWWk..', '..kkkkkkkkkkkk..'],
)

const WITCH_HAT_ROWS = ['..........kk....', '........kkNk....', '.......knnk.....', '......knnnk.....', '......knnk......', '.....knnnnk.....',
  '....kcccccck....', '...knnnnnnnnk...', 'kkknnnnnnnnnnkkk', '.kkkkkkkkkkkkkk.']
const WITCH_HAT = layer(0, [...WITCH_HAT_ROWS.slice(0, 6), '....kccyycck....', ...WITCH_HAT_ROWS.slice(7)], WITCH_HAT_ROWS, WITCH_HAT_ROWS)

const PUMPKIN = layer(2,
  ['......kk', '......kE', '...kkkkE', '..kaAaaA', '.kaAaaAa', '.kaAaaAa', '.kaakaAa', '.kakkkAa', '.kaAaaAa', '.kakakak', '.kakkkkk', '..kaAaaA', '...kkkkk'],
  ['......kk', '......kE', '...kkkkE', '..kaAaaA', '.kaAaaAa', '.kaAaaAa', '.kaAaaAa', '.kaAaaAa', '.kaAaaAa', '.kaAaaAa', '.kaAaaAa', '..kaAaaA', '...kkkkk'],
  ['.......kk.......', '.......kE.......', '...kkkkkEkkkk...', '..kaAaaAaaAaak..', '.kaAaaAaaAaaaak.', '.kaAaaAaaAaaaak.', '.kakaaAaaAaaaak.',
    '.kkkkaAaaAaaaak.', '.kaAaaAaaAaaaak.', '.kakakAaaAaaaak.', '.kkkkaAaaAaaaak.', '..kaAaaAaaAaak..', '...kkkkkkkkkk...'],
)

const GHOST_HEAD = layer(3,
  ['....kkkk', '...kwwww', '..kwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwwkkww', '.kwwkkww', '.kwwkkww', '.kwwwwww', '.kwwwwwk', '.kwwwwww'],
  ['....kkkk', '...kwwww', '..kwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwwwwww', '.kwWwwww', '.kwWwwww', '.kwWwwww', '.kwWwwww'],
  ['.....kkkkk......', '...kkwwwwwkk....', '..kwwwwwwwwwk...', '.kwwwwwwwwwwwk..', '.kwwwwwwwwwwwk..', '.kwwwwwwwwwwwk..', '.kwwwwwwwwwwwk..',
    '.kwkwwwwwwwwwk..', '.kwkwwwwwwwwwk..', '.kwkwwwwwwwwwk..', '.kwwwwwwwwwwwk..', '.kwwwwwwwwWwwk..', '.kwwwwwwwwWwwk..'],
)

const SKULL = layer(4,
  ['........', '.....kkk', '....kwww', '...kwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwkkww', '..kwkkww', '..kwwwwk', '...kwkwk', '....kkkk'],
  ['........', '.....kkk', '....kwww', '...kwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kwWwww', '...kwWww', '....kkkk'],
  ['................', '.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..',
    '..kkkwwwwwwwwk..', '..kkkwwwwwwwwk..', '..kwwwwwwwwwwk..', '...kwkwwwwwwk...', '....kkkkkkkk....'],
)

const DINO_HOOD = layer(3,
  ['......kk', '....kkka', '...keeee', '..keekee', '.keeeeee', '.keekkkk', '.kekw.w.', '.kek....', '.kek....', '.kek....', '.kek....', '.kek....', '..keeeee'],
  ['......kk', '....kkka', '...keeea', '..keeeee', '.keeeeea', '.keeeeee', '.keeeeea', '.keeeeee', '.keeeeea', '.keeeeee', '.keEeeea', '..keEeee', '..keeeee'],
  ['........kk......', '......kkak......', '....kkeeeakk....', '...keekeeeeek...', '..keeeeeeeeeak..', '..kkkkkeeeeeek..', '.......keeeeeak.',
    '.......keeeeeek.', '.......keeeeeak.', '.......keeeeeek.', '.......keeeeeak.', '.......keeeeek..', '...keeeeeeek....'],
)

const KNIGHT_HELM = layer(1,
  ['......kk', '.....kcc', '.....kcC', '...kkkkk', '..kggggg', '.kgggggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kkkkkkk', '.kgGgkgg', '.kgGgggg', '..kkkkkk'],
  ['......kk', '.....kcc', '.....kcC', '...kkkkk', '..kggggg', '.kgggggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '.kgGgggg', '..kkkkkk'],
  ['.......kk.......', '......kcck......', '......kccCk.....', '...kkkkkkkkk....', '..kgggggggggk...', '.kgggggggggggk..', '.kgggggggGgggk..',
    '.kgggggggGgggk..', '.kgggggggGgggk..', '.kgggggggGgggk..', '.kgggggggGgggk..', '.kkkkkgggGgggk..', '.kggkggggGgggk..', '.kgggggggGgggk..', '..kkkkkkkkkkk...'],
)

const SANTA_HAT_ROWS = ['..........kk....', '.........kwwk...', '.......kkkwwk...', '.....kkRRRkk....', '....kRRRRRRk....', '...kRRRRRRRRk...',
  '..kwwwwwwwwwwk..', '..kWWWWWWWWWWk..']
const SANTA_HAT = layer(1,
  [...SANTA_HAT_ROWS, '................', '................', '................', '................', '..kwww....wwwk..', '..kwwwwwwwwwwk..',
    '...kwwwwwwwwk...', '....kwwwwwwk....', '.....kwwwwk.....', '......kkkk......'],
  SANTA_HAT_ROWS,
  [...SANTA_HAT_ROWS, '................', '................', '................', '................', '..kwwwwwk.......', '..kwwwwwwk......',
    '...kwwwwk.......', '....kwwk........', '.....kk.........'],
)

const COWBOY_HAT = layer(2,
  ['....kkkk', '...kuuuk', '...kuuuu', '...kcccc', 'k..kcccc', 'kuuuuuuu', '.kkkkkkk'],
  ['....kkkk', '...kuuuu', '...kuuuu', '...kcccc', 'k..kcccc', 'kuuuuuuu', '.kkkkkkk'],
  ['.....kkkkk......', '....kuuuuuk.....', '....kuuuuuk.....', '....kccccck.....', '....kccccck.....', 'kuuuuuuuuuuuuuuk', '.kkkkkkkkkkkkkk.'],
)

const ANTENNAE = layer(1, ['....kk..', '....kk..', '.....k..', '......k.'], ['....kk..', '....kk..', '.....k..', '......k.'],
  ['......kk........', '......kk........', '.......k........', '........k.......'])

/** Sun: just the star (no body), the same in all directions. */
const SUN_ROWS = ['.......kk.......', '.kkk..kyyk..kkk.', '.kyykkyyyykkyyk.', '.kyykkkkkkkkyyk.', '..kkkYYaaaakkk..', '..kkYYaaaaaakk..',
  '.kykYaaaaaaakyk.', 'kyykaaaaaaaakyyk', 'kyykaaaaaaaakyyk', '.kykaaaaaaaAkyk.', '..kkaaaaaaAAkk..', '..kkkaaaAAAkkk..', '.kyykkkkkkkkyyk.',
  '.kyykkyyyykkyyk.', '.kkk..kyyk..kkk.', '.......kk.......']
const SUN = layer(6, SUN_ROWS, SUN_ROWS, SUN_ROWS)

/** Cape: Q = lining (seen from front/side), q = outside (seen from behind). */
const CAPE_BEHIND: Layer = {
  y: 17,
  down: sym(['kQ......', 'kQ......', 'kQQ.....', 'kQQQ....', 'kQQQ....', '.kkk....']),
  up: [],
  side: ['..........kqk...', '..........kqqk..', '..........kqqk..', '.........kqqqk..', '.........kqqqqk.', '.........kkkkkk.'],
}
const CAPE_BACK: Layer = { y: 16, down: [], up: sym(['...kqqqq', '..kqqqqq', '.kqqqqqq', '.kqqqqqq', '.kqqqqqq', '.kqqqqqq', '..kkkkkk']), side: [] }

const OUTFITS_RAW: readonly Outfit[] = [
  { name: 'Camiseta', body: same(16, TEE_FRONT, TEE_SIDE) },
  {
    name: 'Social',
    body: layer(16, ['...kkwwt', '..kwWwwt', '..kwWwwt', '..ksWWWt'], ['...kkwww', '..kwWwww', '..kwWwww', '..ksWWWW'],
      ['....kwwwwwwk....', '....ktWwwwwk....', '....ktWwwwwk....', '....ksWWWWWk....']),
    pal: { p: '#2a2a3a', o: '#1c1830' },
  },
  {
    name: 'Moletom',
    body: layer(16, ['...kCCcc', '..kcCcwc', '..kcCccc', '..ksCCCC'], ['...kCCCC', '..kcCCCC', '..kcCccc', '..ksCCCC'],
      ['....kcccCCCk....', '....kcCccCCk....', '....kcCcccck....', '....ksCCCCCk....']),
    pal: { p: '#5a5a6a', o: '#e8e8f0' },
  },
  { name: 'Vestido', body: same(16, TEE_FRONT, TEE_SIDE), legs: SKIRT },
  {
    name: 'Terno',
    body: layer(16, ['...kkKwt', '..kKKKwt', '..kKKKKt', '..ksKKKK'], ['...kkKKK', '..kKKKKK', '..kKKKKK', '..ksKKKK'],
      ['....kKKKKKKk....', '....kwKKKKKk....', '....ktKKKKKk....', '....ksKKKKKk....']),
    pal: { p: '#2a3048', o: '#1c1830' },
  },
  {
    name: 'Listrada',
    body: same(16, ['...kkccc', '..kwwwww', '..kcCccc', '..kswwww'],
      ['....kcccccck....', '....kwwwwwwk....', '....kcCcccck....', '....kswwwwwk....']),
  },
  {
    name: 'Ninja',
    costume: true,
    body: same(16, ['...kknnn', '..knNnnn', '..knNnnn', '..kncccc'], ['....knnnnnnk....', '....knNnnnnk....', '....knNnnnnk....', '....knccccck....']),
    pal: { p: '#2a2a36', o: '#1a1a24' },
    head: NINJA_HEAD,
    hidesHair: true,
  },
  {
    name: 'Astronauta',
    costume: true,
    body: layer(16, ['...kkwww', '..kwWwcc', '..kwWwww', '..kwWWWW'], ['...kkwww', '..kwWwww', '..kwWWww', '..kwWWWW'],
      ['....kwwwwwwk....', '....kwWwccwk....', '....kwWwwwwk....', '....kwWWWWWk....']),
    pal: { p: '#f0f0f6', o: '#9a9aaa' },
    tint: { v: 0.35, V: -0.4 },
    head: HELMET,
    hidesHair: true,
  },
  {
    name: 'Super-herói',
    costume: true,
    body: layer(16, ['...kkccc', '..kcCcyy', '..kcCccy', '..ksyyyy'], ['...kkccc', '..kcCccc', '..kcCccc', '..ksyyyy'],
      ['....kcccccck....', '....kcCyyyck....', '....kcCcyyck....', '....ksyyyyyk....']),
    pal: { o: '#d02a3a' },
    tint: { p: 0 },
    cape: true,
  },
  {
    name: 'Mago',
    costume: true,
    body: layer(16, ['...kkccc', '..kcCcyc', '..kcCccc', '..ksCCCC'], ['...kkccc', '..kcCccc', '..kcCccc', '..ksCCCC'],
      ['....kcccccck....', '....kcCcccck....', '....kcCcycck....', '....ksCCCCCk....']),
    legs: ROBE,
    head: WIZARD_HAT,
    hat: true,
  },
  {
    name: 'Robô',
    costume: true,
    body: layer(16, ['...kkggg', '..kgGgcy', '..kgGggg', '..kgGGGG'], ['...kkggg', '..kgGggg', '..kgGggg', '..kgGGGG'],
      ['....kggggggk....', '....kgGgcygk....', '....kgGggggk....', '....kgGGGGGk....']),
    pal: { o: '#3a3a48' },
    tint: { g: -0.45, G: 0.2, p: 0.2 },
    head: ROBOT_HEAD,
    hidesHair: true,
  },
  {
    name: 'Herói da floresta',
    costume: true,
    body: layer(16, ['...kkeee', '..keEeee', '..keEeee', '..ksuuuu'], ['...kkeee', '..keEeee', '..keEeee', '..keuuuu'],
      ['....keeeeeek....', '....keEeeeek....', '....keEeeeek....', '....ksuuuuuk....']),
    pal: { p: '#e8e0c8', o: '#6a4020' },
    tint: { e: 0, E: 0.3 },
    head: FOREST_CAP,
    hat: true,
  },
  {
    name: 'Bombardeiro',
    costume: true,
    body: same(16, ['...kkccc', '..kcCccc', '..kcCccc', '..kbyyyy'], ['....kcccccck....', '....kcCcccck....', '....kcCcccck....', '....kbyyyyyk....']),
    pal: { p: '#f4f4f8', o: '#f06aa8' },
    head: BOMBER_HEAD,
    hidesHair: true,
  },
  {
    name: 'Encanador',
    costume: true,
    body: layer(16, ['...kkcBc', '..kcCBBB', '..kcBByB', '..ksBBBB'], ['...kkcBc', '..kcCBcB', '..kcBBBB', '..ksBBBB'],
      ['....kccBccck....', '....kcBBBBck....', '....kcBBBBBk....', '....ksBBBBBk....']),
    pal: { p: '#3a62d8', o: '#6a3a1a' },
    head: PLUMBER_CAP,
    hat: true,
  },
  {
    name: 'Caçadora espacial',
    costume: true,
    body: same(16, ['..kkkwww', '.kwwwkWw', '.kWWWkWw', '..kskWWW'], ['...kkkwwwwk.....', '..kwwwkWwwwk....', '..kWWWkWwwwk....', '...kskWWWWk.....']),
    pal: { v: '#2a8a3a', V: '#a8f0a8' },
    tint: { w: 0, W: 0.3, p: 0, o: 0.3 },
    head: HELMET,
    hidesHair: true,
  },
  // New items always go at the end: the index is saved in the database.
  {
    name: 'Regata',
    body: same(16, ['...ksccc', '..kssccc', '..ksCccc', '..ksCCCC'], ['....kcccccck....', '....kcscccck....', '....kcscccck....', '....ksCCCCCk....']),
    legs: SHORTS,
  },
  {
    name: 'Jaqueta',
    body: layer(16, ['...kkjcc', '..kjJjcc', '..kjJjcc', '..ksjjCC'], ['...kkjjj', '..kjJjjj', '..kjJjjj', '..ksjjjj'],
      ['....kcjjjjjk....', '....kcJjjjjk....', '....kcJjjjjk....', '....ksjjjjjk....']),
    pal: { j: '#7a4a2a', J: '#5a3420', p: '#3a5a98' },
  },
  {
    name: 'Xadrez',
    body: same(16, ['...kkcCc', '..kCCCCC', '..kcCcCc', '..ksCCCC'], ['....kcCccCck....', '....kCCCCCCk....', '....kcCccCck....', '....ksCCCCCk....']),
  },
  {
    name: 'Suéter',
    body: layer(16, ['...kkcww', '..kcCccc', '..kcwcwc', '..ksCCCC'], ['...kkccc', '..kcCccc', '..kcwcwc', '..ksCCCC'],
      ['....kwwcccck....', '....kcCcccck....', '....kcwcwcck....', '....ksCCCCCk....']),
  },
  {
    name: 'Jaleco',
    body: layer(16, ['...kkwcc', '..kwWwcc', '..kwWwcc', '..ksWwCC'], ['...kkwww', '..kwWwww', '..kwWwww', '..ksWwww'],
      ['....kcwwwwwk....', '....kcWwwwwk....', '....kcWwwwwk....', '....ksWwwwwk....']),
    legs: COAT,
    pal: { p: '#4a4a5a' },
  },
  {
    name: 'Havaiana',
    body: same(16, ['...kkcwc', '..kcCccc', '..kwCwcc', '..ksCCCC'], ['....kcwccwck....', '....kcCcccck....', '....kwCwccck....', '....ksCCCCCk....']),
    legs: SHORTS,
    pal: { p: '#e0c890' },
  },
  {
    name: 'Esporte',
    body: same(16, ['...kkccc', '..kwCcwc', '..kwCcwc', '..kswwww'], ['....kcccccck....', '....kcwcccck....', '....kcwcccck....', '....kswwwwwk....']),
    legs: SHORTS,
    pal: { p: '#f4f4f8', o: '#2a2a36' },
  },
  {
    name: 'Pirata',
    costume: true,
    body: layer(16, ['...kkcww', '..kwcCww', '..kwcCww', '..ksuuuy'], ['...kkccc', '..kwcCcc', '..kwcCcc', '..ksuuuu'],
      ['....kwwcccck....', '....kwwcCcck....', '....kwwcCcck....', '....ksuuuuuk....']),
    pal: { o: '#3a2418' },
    head: PIRATE_HAT,
    hat: true,
  },
  {
    name: 'Vampiro',
    costume: true,
    body: layer(16, ['...kknwR', '..knNnww', '..knNnww', '..ksnnnn'], ['...kknnn', '..knNnnn', '..knNnnn', '..ksnnnn'],
      ['....kRwnnnnk....', '....kwNnnnnk....', '....kwNnnnnk....', '....ksnnnnnk....']),
    pal: { p: '#2a2a36', o: '#1a1a24', q: '#2a2a36' },
    tint: { Q: 0, R: 0 },
    head: FANGS,
    cape: true,
  },
  {
    name: 'Chef',
    costume: true,
    body: layer(16, ['...kkwcc', '..kwWwkw', '..kwWwkw', '..kswWWW'], ['...kkwww', '..kwWwww', '..kwWwww', '..kswWWW'],
      ['....kccwwwwk....', '....kwWwkwwk....', '....kwWwwwwk....', '....ksWWWWWk....']),
    pal: { p: '#3a3a48' },
    head: CHEF_HAT,
    hat: true,
  },
  {
    name: 'Bruxa',
    costume: true,
    body: same(16, ['...kknnn', '..knNnnn', '..knNnnn', '..ksccCy'], ['....knnnnnnk....', '....knNnnnnk....', '....knNnnnnk....', '....ksycccck....']),
    legs: WITCH_ROBE,
    head: WITCH_HAT,
    hat: true,
  },
  {
    name: 'Abóbora',
    costume: true,
    body: same(16, ['...kkccc', '..kcCccc', '..kcCccc', '..ksaaaa'], ['....kcccccck....', '....kcCcccck....', '....kcCcccck....', '....ksaaaaak....']),
    pal: { p: '#2a2a36', o: '#1a1a24' },
    head: PUMPKIN,
    hidesHair: true,
  },
  {
    name: 'Fantasma',
    costume: true,
    body: same(16, ['.kwwwwww', 'kwwwwwww', 'kwWwwwww', 'kwWwwwww'],
      ['.kwwwwwwwwwwwk..', '.kwwwwwwwwWwwk..', '.kwwwwwwwwWwwk..', '.kwwwwwwwwWwwk..']),
    legs: SHEET,
    tint: { w: -0.15, W: 0.15 },
    head: GHOST_HEAD,
    hidesHair: true,
  },
  {
    name: 'Esqueleto',
    costume: true,
    body: same(16, ['...kknnw', '..kwnwww', '..knnnnw', '..kwnwww'], ['....knnwnnnk....', '....kwnwwwnk....', '....knwnnnnk....', '....kwnwwwnk....']),
    legs: BONES,
    tint: { w: -0.35, W: 0 },
    head: SKULL,
    hidesHair: true,
  },
  {
    name: 'Dinossauro',
    costume: true,
    body: layer(16, ['...kkeee', '..keEell', '..keEell', '..kseeee'], ['...kkeee', '..keEeee', '..keEeee', '..keeeee'],
      ['....kleeeeek....', '....klEeeeekkk..', '....klEeeeeeeek.', '....kseeeeeEkk..']),
    tint: { e: 0, E: 0.3, l: -0.5, p: 0, o: 0.3 },
    head: DINO_HOOD,
    hidesHair: true,
  },
  {
    name: 'Cavaleiro',
    costume: true,
    body: layer(16, ['...kkggg', '..kgGgcc', '..kgGgcc', '..kgGGGG'], ['...kkggg', '..kgGggg', '..kgGggg', '..kgGGGG'],
      ['....kggggggk....', '....kcGggggk....', '....kcGggggk....', '....kgGGGGGk....']),
    pal: { p: '#b0b8c8', o: '#7a8296' },
    head: KNIGHT_HELM,
    hidesHair: true,
  },
  {
    name: 'Papai Noel',
    costume: true,
    body: layer(16, ['...kkRRw', '..kRDRRw', '..kwnnny', '..ksRRRw'], ['...kkRRR', '..kRDRRR', '..kwnnnn', '..ksRRRR'],
      ['....kwRRRRRk....', '....kwDRRRRk....', '....kywnnnnk....', '....ksRRRRRk....']),
    pal: { o: '#1c1830' },
    tint: { R: 0, D: 0.3, p: 0.1 },
    head: SANTA_HAT,
    hat: true,
  },
  {
    name: 'Cowboy',
    costume: true,
    body: layer(16, ['...kkucc', '..kcuucc', '..kcuucc', '..ksnnny'], ['...kkuuu', '..kcuuuu', '..kcuuuu', '..ksnnnn'],
      ['....kcuuuuuk....', '....kccuuuuk....', '....kccuuuuk....', '....ksynnnnk....']),
    pal: { p: '#3a5a98', o: '#7a4a2a' },
    head: COWBOY_HAT,
    hat: true,
  },
  {
    name: 'Abelha',
    costume: true,
    body: layer(16, ['...kkyyy', '..knnnnn', '..kyyyyy', '..ksnnnn'], ['..kwwyyy', '.kwWnnnn', '.kwWyyyy', '..kknnnn'],
      ['....kyyyyyyk....', '....knnwwnnk....', '....kyywWyyk....', '....ksnnnnnk....']),
    pal: { p: '#2a2a36', o: '#1a1a24' },
    tint: { y: 0 },
    head: ANTENNAE,
    hat: true,
  },
  {
    name: 'Deus Sol',
    costume: true,
    body: EMPTY,
    pal: { Y: '#fff0a0' },
    head: SUN,
    solo: true,
  },
]

/** `labelKey`: displayed name (translated by the component with `t`); `name` remains the stable identifier. */
export const OUTFITS = OUTFITS_RAW.map(x => ({ ...x, labelKey: optionKey('outfit', x.name) }))

// ---------------------------------------------------------------- accessories

/**
 * slot: 'head' disappears with hat/helmet costumes, 'face' disappears with costumes
 * that cover the face, 'neck' is always shown.
 */
interface Accessory {
  name: string
  slot: 'head' | 'face' | 'neck'
  layer: Layer
}

const ACCESSORIES_RAW: readonly Accessory[] = [
  { name: 'Nenhum', slot: 'neck', layer: EMPTY },
  { name: 'Óculos', slot: 'face', layer: layer(11, ['....kkk.', '....k.kk', '....kkk.'], [], ['...kkk..........', '...k.kkkkk......', '...kkk..........']) },
  { name: 'Óculos escuros', slot: 'face', layer: layer(12, ['...kkkkk', '....kk..'], [], ['..kkkkkkkk......', '...kk...........']) },
  {
    name: 'Boné',
    slot: 'head',
    layer: layer(4, ['........', '.....kkk', '....kccc', '...kcccc', '..kccccc', '.kCCCCCC'],
      ['........', '.....kkk', '....kccc', '...kcccc', '..kccccc', '..kCCCCC'],
      ['................', '.....kkkkkk.....', '....kccccccck...', '...kccccccccck..', '..kccccccccccck.', 'kkkCCCCCCCCCCk..']),
  },
  {
    name: 'Coroa',
    slot: 'head',
    layer: layer(2, ['...k.k.k', '...kykyk', '...kyyyy', '...kyryy', '...kkkkk'], ['...k.k.k', '...kykyk', '...kyyyy', '...kyyyy', '...kkkkk'],
      ['....k.k.k.k.....', '....kykykyk.....', '....kyyyyyyk....', '....kyryyryk....', '....kkkkkkkk....']),
  },
  {
    name: 'Fone de ouvido',
    slot: 'head',
    layer: same(4, ['........', '....kkkk', '...kcccc', '..kc....', '..kc....', '.kcc....', 'kccc....', 'kccc....', '.kkk....'],
      ['................', '....kkkkkk......', '...kcccccck.....', '........kc......', '........kc......', '.......kcck.....', '.......kcck.....', '.......kcck.....', '........kk......']),
  },
  {
    name: 'Laço',
    slot: 'head',
    layer: same(0, ['....kk..', '....kbk.', '....kbbk', '....kbk.', '....kk..'],
      ['........kk.kk...', '........kbkbk...', '.........kbk....', '........kbkbk...', '........kk.kk...']),
  },
  {
    name: 'Orelhas de gato',
    slot: 'head',
    layer: same(2, ['..k.....', '..khk...', '..kbhk..'], ['........k.......', '........khk.....', '.......kbhk.....']),
  },
  // New items always go at the end: the index is saved in the database.
  {
    name: 'Gorro',
    slot: 'head',
    layer: same(2, ['......kk', '.....kww', '...kkkkk', '..kccccc', '..kcCcCc', '..kccccc', '..kwWwWw', '..kkkkkk'],
      ['.......kk.......', '......kwwk......', '....kkkkkkkk....', '...kcccccccck...', '..kcCcCcCcCcCk..', '..kccccccccccck.', '..kwWwWwWwWwWwk.', '..kkkkkkkkkkkkk.']),
  },
  {
    name: 'Cartola',
    slot: 'head',
    layer: same(0, ['...kkkkk', '...knnnn', '...knNnn', '...knnnn', '...kcccc', '.kkkkkkk', 'kNNNNNNN', '.kkkkkkk'],
      ['....kkkkkkk.....', '....knnnnnk.....', '....knNnnnk.....', '....knnnnnk.....', '....kccccck.....', '..kkkkkkkkkkk...', '.kNNNNNNNNNNNk..', '..kkkkkkkkkkk...']),
  },
  {
    name: 'Chapéu de palha',
    slot: 'head',
    layer: same(3, ['....kkkk', '...kzzzz', '...kzZzz', '.kkkcccc', 'kzzzzzzz', '.kkkkkkk'],
      ['.....kkkkk......', '....kzzzzzk.....', '....kzZzzzk.....', '..kkkccccckkk...', 'kzzzzzzzzzzzzzzk', '.kkkkkkkkkkkkkk.']),
  },
  {
    name: 'Chifres',
    slot: 'head',
    layer: same(2, ['...k....', '..kRk...', '..kRRk..', '...kRk..'], ['.....k..........', '....kRk.........', '....kRRk........', '.....kRk........']),
  },
  {
    name: 'Auréola',
    slot: 'head',
    layer: same(0, ['....yyyy', '...y....', '....yyyy'], ['.....yyyyy......', '....y.....y.....', '.....yyyyy......']),
  },
  {
    name: 'Flor',
    slot: 'head',
    layer: layer(5, ['..........kbk...', '.........kbybk..', '..........kbk...'], ['...kbk..........', '..kbybk.........', '...kbk..........'],
      ['.........kbk....', '........kbybk...', '.........kbk....']),
  },
  { name: 'Bigode', slot: 'face', layer: layer(14, ['......HH', '.....H..'], [], ['..HH............', '..H.............']) },
  {
    name: 'Tapa-olho',
    slot: 'face',
    layer: layer(9, ['........k.......', '.......k........', '......k.........', '....kkk.........', '....kkk.........'], [],
      ['........k.......', '.......k........', '......k.........', '...kkk..........', '...kkk..........']),
  },
  { name: 'Máscara', slot: 'face', layer: layer(14, ['..kwwwww', '...kwWww'], [], ['..kwwwwkkkk.....', '...kwWwk........']) },
  {
    name: 'Cachecol',
    slot: 'neck',
    layer: layer(15, ['...kRwRwRwRwk...', '...kRRRRRRRRk...', '....kwRk........', '....kRwk........', '....kkkk........'],
      ['...kRRRRRRRRk...', '...kRwRwRwRwk...'],
      ['...kRwRwRwRk....', '...kRRRRRRRk....', '..kRwk..........', '..kwRk..........', '..kkkk..........']),
  },
  { name: 'Gravata borboleta', slot: 'neck', layer: layer(16, ['....kRRk', '....kRRk'], [], ['....kRk.........', '....kRk.........']) },
]

/** `labelKey`: displayed name (translated by the component with `t`); `name` remains the stable identifier. */
export const ACCESSORIES = ACCESSORIES_RAW.map(x => ({ ...x, labelKey: optionKey('acc', x.name) }))

// ---------------------------------------------------------------- composition

const FIXED: Record<string, string> = {
  k: '#1c1830',
  w: '#f4f4f8',
  W: '#c8ccd8',
  K: '#2a3048',
  n: '#2a2a36',
  N: '#1a1a24',
  v: '#2a3a6a',
  V: '#8ab8f0',
  y: '#f8d030',
  R: '#d02a3a',
  g: '#b0b8c8',
  G: '#7a8296',
  b: '#f06aa8',
  e: '#38a048',
  E: '#20702c',
  u: '#7a4a2a',
  B: '#3a62d8',
  p: '#3a4468',
  o: '#5a3424',
  D: '#a01e2c',
  a: '#f08a20',
  A: '#c0601a',
  U: '#5a3420',
  z: '#f0d088',
  Z: '#c8a050',
  Q: '#d02a3a',
  q: '#d02a3a',
}

/** amount > 0 darkens, < 0 lightens (mixes with white). */
function tone(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  const f = (c: number) => Math.round(amount >= 0 ? c * (1 - amount) : c - (255 - c) * amount)
  return `#${((1 << 24) | (f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1)}`
}

function paint(ctx: CanvasRenderingContext2D, rows: Rows, y0: number, pal: Record<string, string>, flipX: boolean) {
  rows.forEach((raw, dy) => {
    const row = flipX ? flip(raw) : raw
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]!]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(x, y0 + dy, 1, 1)
    }
  })
}

const spriteCache = new Map<string, HTMLCanvasElement>()

/** frame: 0 = standing, 1 and 2 = steps. */
export function characterSprite(look: AvatarLook, dir: Dir, frame: number): HTMLCanvasElement {
  const key = `${look.color}|${look.hair}|${look.skin}|${look.hairStyle ?? 0}|${look.outfit ?? 0}|${look.accessory ?? 0}|${dir}|${frame}`
  const cached = spriteCache.get(key)
  if (cached) return cached

  const outfit = OUTFITS[look.outfit ?? 0] ?? OUTFITS[0]!
  const hairColor = HAIR_COLORS[look.hair] ?? HAIR_COLORS[0]
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[0]
  const pal: Record<string, string> = {
    ...FIXED,
    h: hairColor.base,
    H: hairColor.shade,
    s: skin.base,
    S: skin.shade,
    r: skin.blush,
    c: look.color,
    t: look.color,
    C: tone(look.color, 0.3),
    ...outfit.pal,
  }
  for (const [ch, amount] of Object.entries(outfit.tint ?? {})) pal[ch] = tone(look.color, amount)
  if (outfit.name === 'Super-herói' && look.color.toLowerCase() === '#e83a5a') pal.Q = pal.q = '#f8d030'

  const facing = dir === 'left' || dir === 'right' ? 'side' : dir
  const flipX = dir === 'right'
  const rowsOf = (l: Layer) => (facing === 'side' ? l.side : l[facing])
  const draw = (l: Layer) => paint(ctx, rowsOf(l), l.y, pal, flipX)

  const c = document.createElement('canvas')
  c.width = CHAR_W
  c.height = CHAR_H
  const ctx = c.getContext('2d')!

  if (outfit.solo) {
    paint(ctx, rowsOf(outfit.head!), outfit.head!.y - (frame === 0 ? 0 : 1), pal, flipX)
    spriteCache.set(key, c)
    return c
  }

  if (outfit.cape) draw(CAPE_BEHIND)
  draw(outfit.body)
  const legs = outfit.legs ?? PANTS
  const legRows = facing === 'side' ? legs.side[frame === 1 ? 1 : 0] : frame === 0 ? legs.front[0] : frame === 1 ? legs.front[1] : legs.front[1].map(flip)
  paint(ctx, legRows, 20, pal, flipX)
  draw(HEAD)
  if (!outfit.hidesHair) draw((HAIR_STYLES[look.hairStyle ?? 0] ?? HAIR_STYLES[0]!).layer)
  if (outfit.cape) draw(CAPE_BACK)
  if (outfit.head) draw(outfit.head)
  const acc = ACCESSORIES[look.accessory ?? 0] ?? ACCESSORIES[0]!
  const hidden = acc.slot === 'head' ? outfit.hidesHair || outfit.hat : acc.slot === 'face' && outfit.hidesHair
  if (!hidden) draw(acc.layer)

  spriteCache.set(key, c)
  return c
}

if (import.meta.dev && (HAIR_STYLES.length !== AVATAR_LIMITS.hairStyles || OUTFITS.length !== AVATAR_LIMITS.outfits || ACCESSORIES.length !== AVATAR_LIMITS.accessories)) {
  console.error('[characters] AVATAR_LIMITS (shared/utils/avatar.ts) does not match the drawn options')
}

/** For validation/tests: every row of every layer. */
export function allSpriteRows(): Array<[string, string]> {
  const out: Array<[string, string]> = []
  const add = (name: string, l: Layer) => {
    for (const f of ['down', 'up', 'side'] as const) l[f].forEach((r, i) => out.push([`${name}.${f}[${i}]`, r]))
  }
  add('head', HEAD)
  HAIR_STYLES.forEach(h => add(`hair:${h.name}`, h.layer))
  OUTFITS.forEach((o) => {
    add(`outfit:${o.name}`, o.body)
    if (o.head) add(`outfit:${o.name}:head`, o.head)
    const legs = o.legs ?? PANTS
    ;[...legs.front, ...legs.side].forEach((rows, i) => rows.forEach((r, j) => out.push([`outfit:${o.name}:legs${i}[${j}]`, r])))
  })
  ACCESSORIES.forEach(a => add(`acc:${a.name}`, a.layer))
  add('cape', CAPE_BEHIND)
  add('capeBack', CAPE_BACK)
  return out
}

/** Full look built from the session user (with defaults). */
export function lookOfUser(u: Partial<AvatarLook> | null | undefined): Required<AvatarLook> {
  return {
    color: u?.color ?? '#e83a5a',
    hair: u?.hair ?? 0,
    skin: u?.skin ?? 0,
    hairStyle: u?.hairStyle ?? 0,
    outfit: u?.outfit ?? 0,
    accessory: u?.accessory ?? 0,
    pet: u?.pet ?? 0,
    petStyle: u?.petStyle ?? 0,
  }
}
