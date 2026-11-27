<script setup lang="ts">
import type { MessageKey } from '#shared/i18n'

const { t } = useT()
const { pwa, install } = usePwaInstall()
const busy = ref(false)

async function onInstall() {
  busy.value = true
  try {
    await install()
  }
  finally {
    busy.value = false
  }
}

const GUIDES: Array<{ id: PwaPlatform, titleKey: MessageKey, stepsKey: MessageKey }> = [
  { id: 'desktop', titleKey: 'settings.install.desktop.title', stepsKey: 'settings.install.desktop.steps' },
  { id: 'mac-safari', titleKey: 'settings.install.macSafari.title', stepsKey: 'settings.install.macSafari.steps' },
  { id: 'ios', titleKey: 'settings.install.ios.title', stepsKey: 'settings.install.ios.steps' },
  { id: 'android', titleKey: 'settings.install.android.title', stepsKey: 'settings.install.android.steps' },
  { id: 'firefox', titleKey: 'settings.install.firefox.title', stepsKey: 'settings.install.firefox.steps' },
]

const mine = computed(() => GUIDES.find(g => g.id === pwa.platform)!)
const others = computed(() => GUIDES.filter(g => g.id !== pwa.platform))
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm text-paper/80">
      {{ t('settings.install.intro') }}
    </p>

    <div v-if="pwa.installed" class="px-paper px-3 py-2 font-semibold">
      {{ t('settings.install.installed') }}
    </div>
    <template v-else>
      <button
        v-if="pwa.canPrompt"
        type="button"
        class="px-btn px-btn-green w-full py-3 font-pixel text-xs"
        :disabled="busy"
        @click="onInstall"
      >
        {{ t('settings.install.button') }}
      </button>
      <div class="px-paper space-y-1 px-3 py-2">
        <p class="font-semibold">{{ t(pwa.canPrompt ? 'settings.install.manual' : 'settings.install.here', { title: t(mine.titleKey) }) }}</p>
        <p class="text-sm">{{ t(mine.stepsKey) }}</p>
      </div>
    </template>

    <details class="text-sm">
      <summary class="cursor-pointer font-pixel text-[9px] uppercase text-paper/80">{{ t('settings.install.others') }}</summary>
      <ul class="mt-2 space-y-2">
        <li v-for="g in others" :key="g.id">
          <p class="font-semibold">{{ t(g.titleKey) }}</p>
          <p class="text-paper/70">{{ t(g.stepsKey) }}</p>
        </li>
      </ul>
    </details>
  </div>
</template>
