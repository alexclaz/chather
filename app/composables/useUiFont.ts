import { ref } from 'vue'
import type { MessageKey } from '#shared/i18n'

/** Interface text fonts (pixelated headings stay in "Press Start 2P"). */
export const UI_FONTS = [
  { id: 'pixel', labelKey: 'settings.font.pixel', family: '"Pixelify Sans"' },
  { id: 'rounded', labelKey: 'settings.font.rounded', family: 'Nunito' },
  { id: 'clean', labelKey: 'settings.font.clean', family: 'Inter' },
  { id: 'system', labelKey: 'settings.font.system', family: 'system-ui' },
] as const satisfies ReadonlyArray<{ id: string, labelKey: MessageKey, family: string }>

export type UiFontId = typeof UI_FONTS[number]['id']

const FONT_KEY = 'office.font'
const current = ref<UiFontId>('clean')

function fontOf(id: UiFontId) {
  return UI_FONTS.find(f => f.id === id) ?? UI_FONTS.find(f => f.id === 'clean')!
}

function apply() {
  const root = document.documentElement
  root.style.setProperty('--font-sans', `${fontOf(current.value).family}, ui-sans-serif, system-ui, sans-serif`)
  root.dataset.font = current.value
}

/** Font family for the canvas (names over the characters). */
export function uiFontFamily(): string {
  return `${fontOf(current.value).family}, ui-monospace, monospace`
}

export function useUiFont() {
  function load() {
    try {
      const saved = localStorage.getItem(FONT_KEY)
      if (UI_FONTS.some(f => f.id === saved)) current.value = saved as UiFontId
    }
    catch { /* ignore */ }
    apply()
  }

  function setFont(id: UiFontId) {
    current.value = id
    try {
      localStorage.setItem(FONT_KEY, id)
    }
    catch { /* ignore */ }
    apply()
  }

  return { font: current, setFont, load }
}
