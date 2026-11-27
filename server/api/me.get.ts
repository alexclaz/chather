/** Refreshes the session with the current data from the database (role, company, look). */
export default defineEventHandler(async (event) => {
  const user = await requireActiveUser(event)
  await setUserSession(event, { user })
  return user
})
