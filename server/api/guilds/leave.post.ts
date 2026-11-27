export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  await leaveCurrentGuild(user.id)
  return { ok: true }
})
