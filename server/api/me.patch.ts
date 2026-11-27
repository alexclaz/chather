export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  const body = await readBody(event)
  const has = (k: string) => body?.[k] !== undefined
  const next = {
    name: has('name') ? cleanName(body.name) : user.name,
    color: has('color') ? cleanColor(body.color) : user.color,
    hair: has('hair') ? cleanIndex(body.hair, HAIR_COLORS.length, 'err.invalid.hair') : (user.hair ?? 0),
    skin: has('skin') ? cleanIndex(body.skin, SKIN_TONES.length, 'err.invalid.skin') : (user.skin ?? 0),
    hairStyle: has('hairStyle') ? cleanIndex(body.hairStyle, AVATAR_LIMITS.hairStyles, 'err.invalid.hairStyle') : (user.hairStyle ?? 0),
    outfit: has('outfit') ? cleanIndex(body.outfit, AVATAR_LIMITS.outfits, 'err.invalid.outfit') : (user.outfit ?? 0),
    accessory: has('accessory') ? cleanIndex(body.accessory, AVATAR_LIMITS.accessories, 'err.invalid.accessory') : (user.accessory ?? 0),
    pet: has('pet') ? cleanIndex(body.pet, AVATAR_LIMITS.pets, 'err.invalid.pet') : (user.pet ?? 0),
    petStyle: 0,
  }
  next.petStyle = has('petStyle')
    ? cleanIndex(body.petStyle, petStyleCount(next.pet), 'err.invalid.petStyle')
    : Math.min(user.petStyle ?? 0, petStyleCount(next.pet) - 1)

  const db = await useDb()
  await db.execute(
    'UPDATE users SET name = ?, color = ?, hair = ?, skin = ?, hair_style = ?, outfit = ?, accessory = ?, pet = ?, pet_style = ? WHERE id = ?',
    [next.name, next.color, next.hair, next.skin, next.hairStyle, next.outfit, next.accessory, next.pet, next.petStyle, user.id],
  )
  await setUserSession(event, { user: { ...user, ...next } })
  rtUpdateProfile(user.id, next)
  return next
})
