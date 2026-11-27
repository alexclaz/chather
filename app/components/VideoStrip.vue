<script setup lang="ts">
const emit = defineEmits<{ focusScreen: [id: string] }>()
const { state, toggleMute, setCamViewing } = useOffice()

const { t } = useT()

const me = computed(() => state.players[state.selfId])

/**
 * Stable order (whoever connected first comes first): doesn't read positions, so walking doesn't rebuild the strip
 * or keep swapping the videos around.
 */
const peers = computed(() => Object.entries(state.remote)
  .map(([id, media]) => ({ id, media, player: state.players[id] }))
  .filter(e => e.player))

/**
 * Only the nearest cameras are received (the others show the avatar). Recomputed on every step,
 * but as text sorted by id: it only changes (and only re-renders) when the set changes.
 */
const camKey = computed(() => {
  const a = me.value
  if (!a) return ''
  return peers.value
    .filter(p => p.player!.cam)
    .map(p => ({ id: p.id, d: Math.hypot(p.player!.x - a.x, p.player!.y - a.y) }))
    .sort((x, y) => x.d - y.d)
    .slice(0, MAX_REMOTE_CAMS)
    .map(p => p.id)
    .sort()
    .join()
})
const camSet = computed(() => new Set(camKey.value ? camKey.value.split(',') : []))
watch(camSet, ids => setCamViewing([...ids]), { immediate: true })
onBeforeUnmount(() => setCamViewing([]))
const speaking = computed(() => new Set(state.speaking))
</script>

<template>
  <div>
    <!-- Remote audio (always mounted, proximity volume) -->
    <RemoteAudio v-for="p in peers" :id="p.id" :key="`a-${p.id}`" :stream="p.media.audio" />

    <div v-if="me && (peers.length || state.local.screen)" class="pointer-events-auto flex max-w-[calc(100vw-1rem)] gap-2 overflow-x-auto p-2 sm:max-w-[calc(100vw-2rem)] sm:gap-4">
      <VideoTile
        :name="t('media.tile.you', { name: me.name })"
        :look="me"
        :video="state.localCam"
        :show-video="state.local.cam"
        :speaking="speaking.has(state.selfId)"
        :mic-on="me.mic"
        mirrored
      />
      <button v-if="state.localScreen" class="group relative" @click="emit('focusScreen', state.selfId)">
        <VideoTile :name="me.name" :look="me" :video="state.localScreen" show-video :mic-on="true" :label="t('media.screen.mineLabel')" contain />
        <span class="px-btn absolute right-1 top-1 hidden p-0.5 group-hover:flex"><AppIcon name="maximize" /></span>
      </button>
      <template v-for="p in peers" :key="p.id">
        <VideoTile
          :name="p.player!.name"
          :look="p.player!"
          :video="p.media.cam"
          :show-video="p.player!.cam && camSet.has(p.id)"
          :speaking="speaking.has(p.id)"
          :mic-on="p.player!.mic"
          mutable
          :muted="state.muted.includes(p.player!.userId)"
          @toggle-mute="toggleMute(p.player!.userId)"
        />
        <button v-if="p.player!.screen" class="group relative" @click="emit('focusScreen', p.id)">
          <VideoTile :name="p.player!.name" :look="p.player!" :video="p.media.screen" show-video :mic-on="true" :label="t('media.screen.ofLabel', { name: p.player!.name })" contain />
          <span class="px-btn absolute right-1 top-1 hidden p-0.5 group-hover:flex"><AppIcon name="maximize" /></span>
        </button>
      </template>
    </div>
  </div>
</template>
