export const AVATAR_COLORS = [
  '#e83a5a', '#3a7ae8', '#38b048', '#f0a020', '#9a4ae0',
  '#20b0c0', '#f06aa8', '#6a6a7a', '#e86a2a', '#2a3a8a',
] as const

/** Clothing colors in the avatar editor (includes white, which doesn't work for guilds). */
export const OUTFIT_COLORS = [...AVATAR_COLORS, '#f4f4f8'] as const

export const HAIR_COLORS = [
  { base: '#6a4428', shade: '#4a2c18' },
  { base: '#2e2a36', shade: '#18161e' },
  { base: '#f0c860', shade: '#c89a38' },
  { base: '#d0602e', shade: '#9a401e' },
  { base: '#cfcfda', shade: '#9a9aaa' },
  { base: '#f088b8', shade: '#c85a90' },
  { base: '#5a8ae8', shade: '#3a62b8' },
] as const

export const SKIN_TONES = [
  { base: '#ffdcbc', shade: '#e8b08e', blush: '#f8a8a0' },
  { base: '#f2c494', shade: '#d49c6a', blush: '#ea9480' },
  { base: '#cc8e5c', shade: '#a86e42', blush: '#d4786a' },
  { base: '#94603c', shade: '#74462a', blush: '#a8604c' },
  { base: '#60402a', shade: '#4a2e1c', blush: '#7c4a38' },
] as const

/** Number of avatar options (the artwork lives in app/utils/characters.ts). */
export const AVATAR_LIMITS = {
  hairStyles: 14,
  outfits: 35,
  /** Outfits randomly picked at signup (the first ones in the list; costumes are excluded). */
  regularOutfits: 6,
  accessories: 19,
  pets: 7,
}

/**
 * Pets that follow the character (the artwork lives in app/utils/pets.ts). 0 = no pet.
 * The displayed names live in the `profile` dictionary (profile.pet.<id> and profile.petStyle.<id>.<style>).
 * `styles`: selectable breeds/colors (empty = a single look).
 */
export const PETS: ReadonlyArray<{ id: string, styles: readonly string[] }> = [
  { id: 'none', styles: [] },
  { id: 'dog', styles: ['mutt', 'dalmatian', 'labrador', 'golden', 'husky', 'dachshund', 'pug', 'corgi'] },
  { id: 'cat', styles: ['orange', 'black', 'gray', 'white', 'tuxedo', 'siamese'] },
  { id: 'duck', styles: [] },
  { id: 'chicken', styles: [] },
  { id: 'bird', styles: ['blue', 'red', 'canary', 'parakeet', 'pink'] },
  { id: 'bat', styles: [] },
]

/** How many variations the pet has (at least 1). */
export function petStyleCount(pet: number): number {
  return Math.max(1, PETS[pet]?.styles.length ?? 0)
}

// ---------------------------------------------------------------- desk

export interface DeskStyle {
  finish: number
  monitor: number
  chair: number
  rug: number
  /** Decoration on the right side of the desk. */
  decor: number
  /** Decoration on the left side of the desk. */
  decorLeft: number
  /** Plant pot next to the desk. */
  plant: number
  shape: number
  rugShape: number
  chairModel: number
}

export const DESK_FINISHES = [
  { name: 'Branca', top: '#eef0f6', mid: '#dde0ea', front: '#9aa2bc' },
  { name: 'Madeira', top: '#d8a86c', mid: '#c4925a', front: '#8a5a32' },
  { name: 'Preta', top: '#4e4e5c', mid: '#40404c', front: '#26262e' },
  { name: 'Rosa', top: '#f8cce0', mid: '#f0b4cc', front: '#c87898' },
  { name: 'Menta', top: '#ccf2de', mid: '#ace2c6', front: '#5aa080' },
  { name: 'Azul', top: '#cce0fa', mid: '#acc8f2', front: '#5a78b8' },
  { name: 'Nogueira', top: '#9a6a44', mid: '#865a38', front: '#5a3820' },
  { name: 'Vermelha', top: '#f4b0b0', mid: '#e89494', front: '#a84a4a' },
  { name: 'Amarela', top: '#faecb0', mid: '#f0dc90', front: '#b89a40' },
  { name: 'Lilás', top: '#e4d6f8', mid: '#d0bcf0', front: '#7a62b0' },
  { name: 'Concreto', top: '#cacac6', mid: '#b6b6b2', front: '#7a7a76' },
] as const

export const DESK_SHAPES = ['Reta', 'Arredondada', 'Com gavetas', 'Industrial', 'Com LED'] as const

export const MONITOR_TYPES = [
  'Monitor', 'Dois monitores', 'Notebook', 'Ultrawide', 'Retrô', 'Monitor + vertical', 'Tudo-em-um', 'Gamer RGB', 'Três monitores',
  // no monitor: the day Ronaldo went to the office and forgot his Mac
  'Ronaldo',
] as const

export const CHAIR_COLORS = [
  { name: 'Azul', color: '#4a5a82' },
  { name: 'Preta', color: '#2e2e3a' },
  { name: 'Vermelha', color: '#c0384a' },
  { name: 'Verde', color: '#3a8a4a' },
  { name: 'Roxa', color: '#7a4ab0' },
  { name: 'Rosa', color: '#e070a0' },
  { name: 'Amarela', color: '#e0a820' },
  { name: 'Gamer', color: '#2a2a34', accent: '#e83a3a' },
  { name: 'Branca', color: '#d8dae4' },
  { name: 'Laranja', color: '#e87a2a' },
  { name: 'Ciano', color: '#20a0b8' },
  { name: 'Marrom', color: '#7a4a2a' },
] as const

export const CHAIR_MODELS = ['Escritório', 'Pufe', 'Bola de pilates', 'Banquinho'] as const

export const RUG_STYLES = [
  { name: 'Nenhum', colors: [] },
  { name: 'Vermelho', colors: ['#b4405c', '#e8b850'] },
  { name: 'Azul', colors: ['#3a5aa8', '#e8e8f0'] },
  { name: 'Verde', colors: ['#3a8a4a', '#e8d890'] },
  { name: 'Roxo', colors: ['#6a3a9a', '#f0c860'] },
  { name: 'Arco-íris', colors: [] },
  { name: 'Xadrez', colors: ['#2a2a36', '#f4f4f8'] },
  { name: 'Listrado', colors: ['#f0a020', '#fff4d8'] },
  { name: 'Persa', colors: ['#8a2a3a', '#e8b850', '#2a3a6a'] },
  { name: 'Felpudo', colors: ['#f4f0e8', '#dcd6c8'] },
  { name: 'Grama', colors: ['#4aa858', '#7ac878', '#38904a'] },
  { name: 'Na sua cor', colors: [] },
  { name: 'Oncinha', colors: ['#e8b860', '#6a4020', '#c08a40'] },
  { name: 'Gamer', colors: ['#1c1c28', '#3ad0f0', '#e83ad0'] },
] as const

export const RUG_SHAPES = ['Retangular', 'Oval', 'Redondo'] as const

// New items always go at the end: the index is saved in the database.
export const DESK_DECOR = [
  'Caneca', 'Plantinha', 'Gato', 'Patinho', 'Troféu', 'Porta-retrato', 'Cacto', 'Papéis', 'Luminária', 'Nada',
  'Livros', 'Globo', 'Lâmpada de lava', 'Cubo mágico', 'Garrafa', 'Rosquinha',
] as const

export const PLANT_STYLES = [
  'Folhagem', 'Samambaia', 'Cacto', 'Girassol', 'Bonsai', 'Flores', 'Palmeira', 'Sem planta',
  'Suculentas', 'Costela-de-adão', 'Lavanda', 'Espada-de-são-jorge',
] as const

export function defaultDeskStyle(): DeskStyle {
  return {
    finish: 0,
    monitor: 0,
    chair: 0,
    rug: 0,
    decor: 0,
    decorLeft: 8,
    plant: 0,
    shape: 0,
    rugShape: 0,
    chairModel: 0,
  }
}

/** Validates/normalizes a style coming from the client or the database. */
export function normalizeDeskStyle(v: unknown): DeskStyle {
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const defaults = defaultDeskStyle()
  const pick = (key: keyof DeskStyle, length: number) => {
    const n = Number(src[key])
    return Number.isInteger(n) && n >= 0 && n < length ? n : defaults[key]
  }
  return {
    finish: pick('finish', DESK_FINISHES.length),
    monitor: pick('monitor', MONITOR_TYPES.length),
    chair: pick('chair', CHAIR_COLORS.length),
    rug: pick('rug', RUG_STYLES.length),
    decor: pick('decor', DESK_DECOR.length),
    decorLeft: pick('decorLeft', DESK_DECOR.length),
    plant: pick('plant', PLANT_STYLES.length),
    shape: pick('shape', DESK_SHAPES.length),
    rugShape: pick('rugShape', RUG_SHAPES.length),
    chairModel: pick('chairModel', CHAIR_MODELS.length),
  }
}
