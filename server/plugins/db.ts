export default defineNitroPlugin(() => {
  useDb()
    .then(() => console.log('[db] database ready'))
    .catch(err => console.error('[db] failed to connect/migrate:', err.message))
})
