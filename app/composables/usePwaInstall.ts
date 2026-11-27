import { reactive } from 'vue'

/** Chrome/Edge event (Windows, macOS, Linux, Android) that opens the "install app" prompt. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type PwaPlatform = 'ios' | 'android' | 'mac-safari' | 'firefox' | 'desktop'

const pwa = reactive({
  /** The browser allowed one-click install (we keep the event to use on the button). */
  canPrompt: false,
  /** Already running as an installed app (or just got installed). */
  installed: false,
  platform: 'desktop' as PwaPlatform,
})

let deferred: BeforeInstallPromptEvent | null = null

function detectPlatform(): PwaPlatform {
  const ua = navigator.userAgent
  // iPadOS presents itself as a Mac, but has touch
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Firefox\//.test(ua)) return 'firefox'
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) return 'mac-safari'
  return 'desktop'
}

/** Called once at startup (plugin): registers the service worker and listens for the install prompt. */
export function initPwa() {
  pwa.platform = detectPlatform()
  pwa.installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    pwa.canPrompt = true
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    pwa.canPrompt = false
    pwa.installed = true
  })
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(err => console.warn('[pwa] service worker', err))
  }
}

async function install(): Promise<boolean> {
  if (!deferred) return false
  const ev = deferred
  // the event can only be used once
  deferred = null
  pwa.canPrompt = false
  await ev.prompt()
  const { outcome } = await ev.userChoice
  if (outcome === 'accepted') pwa.installed = true
  return outcome === 'accepted'
}

export function usePwaInstall() {
  return { pwa, install }
}
