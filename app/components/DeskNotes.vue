<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useT()
const notes = ref<DeskNote[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    notes.value = await $fetch<DeskNote[]>('/api/desk-notes')
    if (notes.value.some(n => !n.read)) await $fetch('/api/desk-notes/read', { method: 'POST' })
  }
  finally {
    loading.value = false
  }
})

async function remove(id: number) {
  await $fetch(`/api/desk-notes/${id}`, { method: 'DELETE' }).catch(() => {})
  notes.value = notes.value.filter(n => n.id !== id)
}

function when(at: number) {
  return new Date(at).toLocaleString(locale.value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('close')">
    <div class="px-window flex max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 p-4 sm:p-5">
      <div class="flex items-center justify-between">
        <h2 class="px-title text-sm">{{ t('desk.notes.title') }}</h2>
        <button type="button" class="px-btn px-btn-red p-0.5" @click="emit('close')"><AppIcon name="x" /></button>
      </div>
      <div class="flex-1 space-y-3 overflow-y-auto">
        <p v-if="loading" class="text-center text-paper/70">{{ t('desk.notes.loading') }}</p>
        <p v-else-if="!notes.length" class="py-8 text-center text-paper/70">{{ t('desk.notes.empty') }}</p>
        <div
          v-for="n in notes"
          :key="n.id"
          class="relative border-[3px] border-ink bg-[#fff4a0] p-3 text-ink shadow-[3px_3px_0_rgba(0,0,0,0.35)]"
        >
          <span v-if="!n.read" class="absolute -right-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[7px] leading-4 text-white">{{ t('desk.notes.new') }}</span>
          <p class="whitespace-pre-wrap break-words text-[15px] leading-snug">{{ n.text }}</p>
          <div class="mt-2 flex items-center justify-between text-xs text-ink/60">
            <span class="flex items-center gap-1">
              <span class="h-2.5 w-2.5 border-2 border-ink" :style="{ backgroundColor: n.fromColor }" />
              {{ n.fromName }} · {{ when(n.at) }}
            </span>
            <button class="font-semibold text-nes-red hover:underline" @click="remove(n.id)">{{ t('desk.notes.delete') }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
