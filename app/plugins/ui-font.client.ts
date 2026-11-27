/** Applies the font chosen by the person before mounting the pages. */
export default defineNuxtPlugin(() => {
  useUiFont().load()
})
