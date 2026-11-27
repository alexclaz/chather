<script setup lang="ts">
const { binds, setBind, resetBinds } = useKeybinds()
const { t } = useT()

const capturing = ref<BindAction | null>(null)
const error = ref('')

function capture(action: BindAction) {
  error.value = ''
  capturing.value = capturing.value === action ? null : action
}

function onKey(e: KeyboardEvent) {
  if (!capturing.value) return
  e.preventDefault()
  e.stopPropagation()
  if (e.code === 'Escape') {
    capturing.value = null
    return
  }
  // waits for the main key when only a modifier was pressed (except for talk/defend)
  const onlyModifier = ['MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)
  if (onlyModifier && capturing.value !== 'pushToTalk' && capturing.value !== 'block') return
  const err = setBind(capturing.value, bindFromEvent(e))
  if (err) {
    error.value = err
    return
  }
  capturing.value = null
}
// capture phase: grabs the key before the office shortcuts
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="space-y-4">
    <div class="px-paper space-y-1 p-3 text-sm">
      <p>{{ t('keys.help.mic', { key: keyLabel(binds.pushToTalk) }) }}</p>
      <p>{{ t('keys.help.cam', { key: keyLabel(binds.toggleCam) }) }}</p>
    </div>

    <div v-for="g in BIND_GROUPS" :key="g.titleKey">
      <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t(g.titleKey) }}</p>
      <div class="grid gap-1.5 sm:grid-cols-2">
        <div v-for="a in g.actions" :key="a.id" class="px-paper flex items-center justify-between gap-2 px-2 py-1">
          <span class="text-sm">{{ t(a.labelKey) }}</span>
          <button
            type="button"
            class="px-btn min-w-20 px-2 py-0.5 font-pixel text-[9px]"
            :class="capturing === a.id ? 'px-btn-blue animate-pulse' : !binds[a.id] && 'px-btn-red'"
            @click="capture(a.id)"
          >
            {{ capturing === a.id ? t('keys.capturing') : keyLabel(binds[a.id]) }}
          </button>
        </div>
      </div>
    </div>

    <p class="text-xs text-paper/60">{{ t('keys.help.footer') }}</p>
    <p v-if="error" class="px-paper px-3 py-1 text-sm !text-nes-red">{{ error }}</p>
    <button type="button" class="px-btn px-3 py-1.5 text-sm" @click="resetBinds(); error = ''">{{ t('keys.reset') }}</button>
  </div>
</template>
