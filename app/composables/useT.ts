import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, pickLocale, translate, type Locale, type MessageKey, type MessageParams } from '#shared/i18n'

/** Current language (reactive). Comes from the cookie; without a cookie, from the browser language. */
export function useLocale() {
  const cookie = useCookie<string | null>(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const locale = useState<Locale>('locale', () => {
    if (isLocale(cookie.value)) return cookie.value
    const header = import.meta.server ? useRequestHeaders(['accept-language'])['accept-language'] : navigator.languages.join(',')
    return pickLocale(header)
  })
  function setLocale(next: Locale) {
    locale.value = next
    cookie.value = next
  }
  return { locale, setLocale }
}

/** Reactive translation for templates and `setup`: `const { t } = useT()` and `t('login.title')`. */
export function useT() {
  const { locale, setLocale } = useLocale()
  const t = (key: MessageKey, params?: MessageParams) => translate(locale.value, key, params)
  return { t, locale, setLocale }
}

export { DEFAULT_LOCALE }
