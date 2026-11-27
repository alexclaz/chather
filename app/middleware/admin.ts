export default defineNuxtRouteMiddleware(() => {
  const { loggedIn, user } = useUserSession()
  if (!loggedIn.value) return navigateTo('/login')
  // The real check is on the server; this only avoids opening the page needlessly
  if (user.value?.role !== 'admin' && user.value?.role !== 'superadmin') return navigateTo('/')
})
