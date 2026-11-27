import { DEFAULT_LOCALE, translate, type Locale, type MessageKey, type MessageParams } from '#shared/i18n'

let current: Locale = DEFAULT_LOCALE

/** Maintained by the i18n.ts plugin; only the client uses it. */
export function setCurrentLocale(l: Locale) {
  current = l
}

/** Translation outside components (handlers, utils, composables without Vue context): reads the language at call time.
 *  In templates use `t` from `useT()`, which is reactive. */
export function tr(key: MessageKey, params?: MessageParams): string {
  return translate(current, key, params)
}

/** Formats date/time in the current language. */
export function formatDate(at: number | Date, options: Intl.DateTimeFormatOptions): string {
  return new Date(at).toLocaleString(current, options)
}
