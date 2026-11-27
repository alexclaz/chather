import type { MessageKey } from '#shared/i18n'

export function cleanName(v: unknown): string {
  const name = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
  if (name.length < 2) throw createError({ statusCode: 400, message: serverT('err.name') })
  return name
}

export function cleanColor(v: unknown): string {
  const color = String(v ?? '').toLowerCase()
  if (!/^#[0-9a-f]{6}$/.test(color)) throw createError({ statusCode: 400, message: serverT('err.color') })
  return color
}

export function cleanEmail(v: unknown): string {
  const email = String(v ?? '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
    throw createError({ statusCode: 400, message: serverT('err.email') })
  }
  return email
}

export function cleanIndex(v: unknown, length: number, invalidKey: MessageKey): number {
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0 || n >= length) throw createError({ statusCode: 400, message: serverT(invalidKey) })
  return n
}

/** `users` row → session user. */
export function sessionUserFromRow(r: Record<string, any>) {
  return {
    id: Number(r.id),
    name: String(r.name),
    email: String(r.email),
    color: String(r.color),
    hair: Number(r.hair ?? 0),
    skin: Number(r.skin ?? 0),
    hairStyle: Number(r.hair_style ?? 0),
    outfit: Number(r.outfit ?? 0),
    accessory: Number(r.accessory ?? 0),
    pet: Number(r.pet ?? 0),
    petStyle: Number(r.pet_style ?? 0),
    role: (['superadmin', 'admin', 'member'].includes(r.role) ? r.role : 'member') as Role,
    companyId: Number(r.company_id ?? 0),
  }
}
