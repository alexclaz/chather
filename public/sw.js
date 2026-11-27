/*
 * Minimal service worker: exists so the browser offers "install as app".
 * Caches nothing (always network), so a new version arrives immediately.
 */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

// The worker can't see the language chosen in the app: it uses the browser's, falling back to English.
const OFFLINE = {
  en: { title: 'Offline', text: 'No connection to the office.', retry: 'Try again' },
  pt: { title: 'Sem conexão', text: 'Sem conexão com o escritório.', retry: 'Tentar de novo' },
}

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  const m = OFFLINE[String(self.navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en']
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + `<title>${m.title}</title><body style="margin:0;display:grid;place-items:center;height:100vh;background:#0e0b1e;color:#f8f6ee;font-family:sans-serif;text-align:center">`
    + `<div><p style="font-size:2rem">📡</p><p>${m.text}</p><button onclick="location.reload()" style="padding:.6rem 1.2rem;font-size:1rem">${m.retry}</button></div>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  )))
})
