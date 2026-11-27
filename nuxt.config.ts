import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  // The CLI reads PORT before loading .env; here .env has already been loaded
  devServer: {
    port: Number(process.env.PORT || process.env.APP_PORT) || 3000,
  },
  modules: ['nuxt-auth-utils'],
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  app: {
    head: {
      title: 'Chather',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        // install as an app (PWA): Chrome/Edge/Android use the manifest, iPhone/Safari use the apple-* tags
        { name: 'theme-color', content: '#1c1830' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'Chather' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest?v=2' },
        // favicon: pixel-art chat bubble (SVG stays sharp at any size; .ico for old browsers)
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png?v=2' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Nunito:wght@400..800&family=Pixelify+Sans:wght@400..700&family=Press+Start+2P&display=swap' },
      ],
    },
  },
  // The office is 100% client-side (canvas + LiveKit).
  // HTML is not cached: after a deploy, reloading always picks up the new version.
  routeRules: {
    '/': { ssr: false, headers: { 'cache-control': 'no-cache' } },
    '/admin': { ssr: false, headers: { 'cache-control': 'no-cache' } },
    '/login': { headers: { 'cache-control': 'no-cache' } },
    '/sw.js': { headers: { 'cache-control': 'no-cache' } },
  },
  runtimeConfig: {
    // 'sqlite' or 'mysql'. Empty: MySQL if mysql.host is set, otherwise SQLite.
    dbDriver: '',
    mysql: {
      host: '',
      port: 3306,
      user: '',
      pass: '',
      database: 'chather',
    },
    // SQLite database file (relative to the working directory). In production, point it at a volume.
    sqlite: {
      path: '.data/chather.db',
    },
    // Media server (SFU) for voice/video/screen. Empty url = same domain (the proxy forwards /rtc to LiveKit).
    livekit: {
      url: '',
      apiKey: '',
      apiSecret: '',
    },
  },
  nitro: {
    experimental: {
      websocket: true,
      // useEvent(): the request locale is available in server helpers without passing the event
      asyncContext: true,
    },
  },
})
