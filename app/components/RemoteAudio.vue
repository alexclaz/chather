<script setup lang="ts">
const props = defineProps<{ id: string, stream: MediaStream | null }>()
const el = ref<HTMLAudioElement>()
const { state } = useOffice()

/** Proximity volume is computed here: walking only updates this element, not the whole video strip. */
const volume = computed(() => {
  const a = state.players[state.selfId]
  const b = state.players[props.id]
  if (!a || !b) return 1
  if (state.muted.includes(b.userId)) return 0
  const za = privateAreaAt(a.x, a.y)
  if (za && za.id === privateAreaAt(b.x, b.y)?.id) return 1
  return proximityVolume(Math.hypot(a.x - b.x, a.y - b.y))
})

watchEffect(() => {
  if (!el.value) return
  if (el.value.srcObject !== props.stream) {
    el.value.srcObject = props.stream
    el.value.play().catch(() => {
      state.audioLocked = true
    })
  }
  el.value.volume = Math.min(1, Math.max(0, volume.value * state.outputVolume))
})

// Output chosen in the audio menu (headphones/speaker); not every browser lets you switch
watchEffect(() => {
  const audio = el.value as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | undefined
  const sink = state.devices.speaker
  if (audio?.setSinkId && (audio as any).sinkId !== sink) audio.setSinkId(sink).catch(() => {})
})
</script>

<template>
  <audio ref="el" autoplay playsinline class="hidden" />
</template>
