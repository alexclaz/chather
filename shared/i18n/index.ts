// Dicionários por namespace: shared/i18n/en/<ns>.ts é a fonte (inglês); pt-BR/<ns>.ts precisa ter as mesmas chaves
// (o `satisfies` quebra o vue-tsc se faltar alguma). Chaves são planas e começam com o nome do namespace.
import en_app from './en/app'
import en_auth from './en/auth'
import en_admin from './en/admin'
import en_err from './en/err'
import en_rt from './en/rt'
import en_office from './en/office'
import en_arena from './en/arena'
import en_social from './en/social'
import en_desk from './en/desk'
import en_media from './en/media'
import en_settings from './en/settings'
import en_profile from './en/profile'
import en_keys from './en/keys'
import pt_app from './pt-BR/app'
import pt_auth from './pt-BR/auth'
import pt_admin from './pt-BR/admin'
import pt_err from './pt-BR/err'
import pt_rt from './pt-BR/rt'
import pt_office from './pt-BR/office'
import pt_arena from './pt-BR/arena'
import pt_social from './pt-BR/social'
import pt_desk from './pt-BR/desk'
import pt_media from './pt-BR/media'
import pt_settings from './pt-BR/settings'
import pt_profile from './pt-BR/profile'
import pt_keys from './pt-BR/keys'

export const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'pt-BR', label: 'Português (Brasil)' },
] as const

export type Locale = (typeof LOCALES)[number]['code']
export const DEFAULT_LOCALE: Locale = 'en'
export const LOCALE_COOKIE = 'chather_locale'

const en = {
  ...en_app,
  ...en_auth,
  ...en_admin,
  ...en_err,
  ...en_rt,
  ...en_office,
  ...en_arena,
  ...en_social,
  ...en_desk,
  ...en_media,
  ...en_settings,
  ...en_profile,
  ...en_keys,
}

export type MessageKey = keyof typeof en
export type MessageParams = Record<string, string | number>

const ptBR: Record<MessageKey, string> = {
  ...pt_app,
  ...pt_auth,
  ...pt_admin,
  ...pt_err,
  ...pt_rt,
  ...pt_office,
  ...pt_arena,
  ...pt_social,
  ...pt_desk,
  ...pt_media,
  ...pt_settings,
  ...pt_profile,
  ...pt_keys,
}

export const MESSAGES: Record<Locale, Record<MessageKey, string>> = { en, 'pt-BR': ptBR }

/** Traduz `key` para `locale`, trocando `{nome}` pelos valores de `params`. Chave desconhecida volta como está. */
export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const text = MESSAGES[locale]?.[key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m))
}

export function isLocale(v: unknown): v is Locale {
  return LOCALES.some(l => l.code === v)
}

/** Primeiro candidato (cookie, idioma do navegador…) que corresponde a um idioma suportado; senão o padrão. */
export function pickLocale(...candidates: Array<string | null | undefined>): Locale {
  for (const raw of candidates) {
    for (const part of String(raw ?? '').split(',')) {
      const tag = part.split(';')[0]!.trim().toLowerCase()
      if (!tag) continue
      const exact = LOCALES.find(l => l.code.toLowerCase() === tag)
      if (exact) return exact.code
      const base = LOCALES.find(l => l.code.toLowerCase().split('-')[0] === tag.split('-')[0])
      if (base) return base.code
    }
  }
  return DEFAULT_LOCALE
}
