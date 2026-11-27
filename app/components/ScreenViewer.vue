<script setup lang="ts">
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ close: [] }>()
const { state } = useOffice()
const { t } = useT()

const player = computed(() => state.players[props.id])
const stream = computed(() => props.id === state.selfId ? state.localScreen : state.remote[props.id]?.screen ?? null)
const active = computed(() => !!player.value?.screen && !!stream.value)

watch(active, (on) => {
  if (!on) emit('close')
})

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="absolute inset-0 z-40 flex bg-ink/80 p-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[calc(env(safe-area-inset-bottom)+0.5rem)] sm:p-6">
    <div class="px-window flex min-h-0 flex-1 flex-col p-3">
      <div class="mb-3 flex items-center justify-between">
        <span class="px-title text-[11px]">{{ id === state.selfId ? t('media.screen.mine') : t('media.screen.of', { name: (player?.name ?? '').toUpperCase() }) }}</span>
        <button class="px-btn px-btn-red p-1" :title="t('media.screen.close')" @click="emit('close')">
          <AppIcon name="x" />
        </button>
      </div>
      <div class="min-h-0 flex-1">
        <VideoTile
          v-if="player"
          :name="player.name"
          :look="player"
          :video="stream"
          show-video
          :mic-on="true"
          :label="player.name"
          large
          contain
        />
      </div>
    </div>
  </div>
</template>
