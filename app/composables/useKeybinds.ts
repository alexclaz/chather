import { reactive } from 'vue'
import type { MessageKey } from '#shared/i18n'

/** Actions with a configurable key (WASD/arrow movement is fixed). */
export type BindAction =
  | 'chat' | 'emoji' | 'people' | 'guilds' | 'interact' | 'myDesk' | 'pushToTalk' | 'toggleCam'
  | 'punch' | 'kick' | 'energy' | 'spin' | 'block' | 'shoot'

/**
 * Format: "KeyT", or a combination with modifiers "Mod+KeyM" / "Shift+KeyX" / "Alt+…".
 * "Mod" = ⌘ on Mac, Ctrl on Windows/Linux.
 */
export const BIND_DEFAULTS: Record<BindAction, string> = {
  chat: 'KeyT',
  emoji: '',
  people: 'KeyP',
  guilds: 'KeyG',
  interact: 'KeyE',
  /** Walks to your own desk. */
  myDesk: 'KeyM',
  /** Hold = talk; two quick taps = open/close the microphone. */
  pushToTalk: 'KeyX',
  /** Two quick taps = turn the camera on/off. */
  toggleCam: 'KeyV',
  punch: 'KeyJ',
  kick: 'KeyK',
  energy: 'KeyL',
  spin: 'KeyU',
  block: 'KeyI',
  /** Paintball: holding fires continuously. */
  shoot: 'Space',
}

/** `titleKey`/`labelKey`: dictionary keys (namespace `keys`); whoever displays them translates with t(). */
export const BIND_GROUPS: Array<{ titleKey: MessageKey, actions: Array<{ id: BindAction, labelKey: MessageKey }> }> = [
  {
    titleKey: 'keys.group.general',
    actions: [
      { id: 'chat', labelKey: 'keys.action.chat' },
      { id: 'emoji', labelKey: 'keys.action.emoji' },
      { id: 'people', labelKey: 'keys.action.people' },
      { id: 'guilds', labelKey: 'keys.action.guilds' },
      { id: 'interact', labelKey: 'keys.action.interact' },
      { id: 'myDesk', labelKey: 'keys.action.myDesk' },
    ],
  },
  {
    titleKey: 'keys.group.voice',
    actions: [
      { id: 'pushToTalk', labelKey: 'keys.action.pushToTalk' },
      { id: 'toggleCam', labelKey: 'keys.action.toggleCam' },
    ],
  },
  {
    titleKey: 'keys.group.arena',
    actions: [
      { id: 'punch', labelKey: 'keys.action.punch' },
      { id: 'kick', labelKey: 'keys.action.kick' },
      { id: 'energy', labelKey: 'keys.action.energy' },
      { id: 'spin', labelKey: 'keys.action.spin' },
      { id: 'block', labelKey: 'keys.action.block' },
    ],
  },
  {
    titleKey: 'keys.group.paintball',
    actions: [
      { id: 'shoot', labelKey: 'keys.action.shoot' },
    ],
  },
]

/** Reserved keys (movement, reaction numbers, Enter/Esc). */
export const RESERVED_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Enter', 'Escape', 'Tab',
])

// v3: X talk / 2x X microphone, 2x V camera — ignores what was saved in earlier versions
const STORAGE_KEY = 'office.keybinds.v3'

const binds = reactive<Record<BindAction, string>>({ ...BIND_DEFAULTS })

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    const keys = Object.keys(BIND_DEFAULTS) as BindAction[]
    for (const k of keys) {
      if (typeof saved[k] === 'string') binds[k] = saved[k]
    }
    // New action (not saved yet) whose default key the person already used for another: left without a key
    for (const k of keys) {
      if (typeof saved[k] !== 'string' && keys.some(o => o !== k && typeof saved[o] === 'string' && binds[o] === binds[k])) binds[k] = ''
    }
  }
  catch { /* no localStorage or invalid JSON: defaults */ }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(binds))
  }
  catch { /* ignore */ }
}

if (typeof window !== 'undefined') load()

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

const MODIFIER_CODES = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'])

interface ParsedBind { code: string, mod: boolean, shift: boolean, alt: boolean }

function parseBind(bind: string): ParsedBind {
  const parts = bind.split('+')
  const code = parts.pop() ?? ''
  return { code, mod: parts.includes('Mod'), shift: parts.includes('Shift'), alt: parts.includes('Alt') }
}

/** Builds the bind from a pressed key (with the modifiers held down). */
export function bindFromEvent(e: KeyboardEvent): string {
  if (MODIFIER_CODES.has(e.code)) return e.code // modifier alone (e.g. Shift to talk)
  const mods = [(e.metaKey || e.ctrlKey) && 'Mod', e.shiftKey && 'Shift', e.altKey && 'Alt'].filter(Boolean)
  return [...mods, e.code].join('+')
}

/** Key that produces a character (must not trigger while typing). */
export function isCharacterBind(bind: string): boolean {
  const { code, mod, alt } = parseBind(bind)
  return !mod && !alt && /^(Key|Digit|Space|Backquote|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Backslash|Intl)/.test(code)
}

/** Friendly name of a bind (e.g. "⌘ M", "Ctrl+M", "Caps Lock"). */
export function keyLabel(bind: string): string {
  if (!bind) return '—'
  const { code, mod, shift, alt } = parseBind(bind)
  const mods = [mod && (isMac ? '⌘' : 'Ctrl'), shift && (isMac ? '⇧' : 'Shift'), alt && (isMac ? '⌥' : 'Alt')].filter(Boolean)
  return [...mods, codeLabel(code)].join(isMac ? ' ' : '+')
}

function codeLabel(code: string): string {
  if (!code) return '—'
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  const names: Record<string, string> = {
    CapsLock: 'Caps Lock',
    Space: tr('keys.key.space'),
    ShiftLeft: tr('keys.key.shiftLeft'),
    ShiftRight: tr('keys.key.shiftRight'),
    ControlLeft: tr('keys.key.ctrlLeft'),
    ControlRight: tr('keys.key.ctrlRight'),
    AltLeft: tr('keys.key.altLeft'),
    AltRight: tr('keys.key.altRight'),
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Semicolon: ';',
    Quote: '\'',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backslash: '\\',
  }
  return names[code] ?? (code.startsWith('Numpad') ? tr('keys.key.numpad', { key: code.slice(6) }) : code)
}

/** Typing in a text field? (shortcuts don't apply) */
export function isTypingTarget(e: Event): boolean {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

export function useKeybinds() {
  /** Is the event's key this action's key? (keyup: only compares the key) */
  function is(action: BindAction, e: KeyboardEvent): boolean {
    const bind = binds[action]
    if (!bind) return false
    const b = parseBind(bind)
    if (e.code !== b.code) return false
    if (e.type === 'keyup' || MODIFIER_CODES.has(b.code)) return true
    return b.mod === (e.metaKey || e.ctrlKey) && b.shift === e.shiftKey && b.alt === e.altKey
  }

  /** Binds a key to an action; if another action was using the key, it is left without a key. */
  function setBind(action: BindAction, code: string): string | null {
    if (RESERVED_KEYS.has(code)) return tr('keys.err.reserved', { key: keyLabel(code) })
    if (MODIFIER_CODES.has(code) && action !== 'pushToTalk' && action !== 'block') return tr('keys.err.modifierOnly')
    for (const k of Object.keys(binds) as BindAction[]) {
      if (k !== action && binds[k] === code) binds[k] = ''
    }
    binds[action] = code
    save()
    return null
  }

  function resetBinds() {
    Object.assign(binds, BIND_DEFAULTS)
    save()
  }

  return { binds, is, setBind, resetBinds, label: (a: BindAction) => keyLabel(binds[a]) }
}
