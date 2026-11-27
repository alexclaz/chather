import { LOCALE_COOKIE, isLocale, pickLocale, translate, type Locale, type MessageKey, type MessageParams } from '#shared/i18n'
import type { H3Event } from 'h3'
import { useEvent } from 'nitropack/runtime'

/** Request locale: cookie chosen in the UI, otherwise Accept-Language. */
export function localeOf(event: H3Event): Locale {
  const c = getCookie(event, LOCALE_COOKIE)
  return isLocale(c) ? c : pickLocale(getRequestHeader(event, 'accept-language'))
}

/** Locale of a WebSocket connection (the handshake carries the cookies). */
export function localeOfHeaders(headers: { get(name: string): string | null | undefined } | undefined): Locale {
  const cookie = headers?.get('cookie') ?? ''
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`))
  const c = m ? decodeURIComponent(m[1]!) : undefined
  return isLocale(c) ? c : pickLocale(headers?.get('accept-language'))
}

/**
 * Message in the locale of the current request (uses Nitro async context, so it works in
 * helpers without `event`). Pass `locale` to translate for someone else (e.g. the recipient of a notice).
 */
export function serverT(key: MessageKey, params?: MessageParams, locale?: Locale): string {
  let l = locale
  if (!l) {
    try {
      l = localeOf(useEvent())
    }
    catch {
      l = pickLocale()
    }
  }
  return translate(l, key, params)
}
