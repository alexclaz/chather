/** Current language available to code outside components (`tr`) and the lang attribute of <html>. */
export default defineNuxtPlugin(() => {
  const { locale } = useLocale()
  setCurrentLocale(locale.value)
  watch(locale, l => setCurrentLocale(l))
  useHead({ htmlAttrs: { lang: computed(() => locale.value) } })
})
