import type { MessageKey } from '../i18n'

export type Role = 'superadmin' | 'admin' | 'member'

export const ROLES: readonly Role[] = ['superadmin', 'admin', 'member']

/** Dictionary key (namespace `profile`); whoever displays it translates with t(ROLE_LABEL_KEY[role]). */
export const ROLE_LABEL_KEY = {
  superadmin: 'profile.role.superadmin',
  admin: 'profile.role.admin',
  member: 'profile.role.member',
} as const satisfies Record<Role, MessageKey>

/** "empresa.com, @outra.com.br" → ["empresa.com", "outra.com.br"] (lowercase, no duplicates). */
export function parseDomains(input: string): string[] {
  const out = new Set<string>()
  for (const raw of String(input ?? '').split(/[\s,;]+/)) {
    const d = raw.trim().toLowerCase().replace(/^@/, '')
    if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d)) out.add(d)
  }
  return [...out]
}

export type GuildPolicy = 'open' | 'invite' | 'closed'

/** `labelKey`/`hintKey`: dictionary keys (namespace `profile`); whoever displays them translates with t(). */
export const GUILD_POLICIES = {
  open: { labelKey: 'profile.policy.open', icon: '🔓', hintKey: 'profile.policy.open.hint' },
  invite: { labelKey: 'profile.policy.invite', icon: '✉️', hintKey: 'profile.policy.invite.hint' },
  closed: { labelKey: 'profile.policy.closed', icon: '🔒', hintKey: 'profile.policy.closed.hint' },
} as const satisfies Record<GuildPolicy, { labelKey: MessageKey, icon: string, hintKey: MessageKey }>
