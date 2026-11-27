/** "Install as app": Chrome's install prompt arrives early, so we start listening as soon as the app opens. */
export default defineNuxtPlugin(() => {
  initPwa()
})
