<script setup lang="ts">
const props = defineProps<{
  name: string
  look: AvatarLook
  video: MediaStream | null
  showVideo: boolean
  /** Speaking now (detected by the media server). */
  speaking?: boolean
  micOn: boolean
  mirrored?: boolean
  label?: string
  large?: boolean
  contain?: boolean
  /** Shows the mute button (only for other people). */
  mutable?: boolean
  /** Muted by me. */
  muted?: boolean
}>()
const emit = defineEmits<{ toggleMute: [] }>()
const { t } = useT()

const videoEl = ref<HTMLVideoElement>()
const speaking = computed(() => !!props.speaking && props.micOn && !props.muted)

watchEffect(() => {
  const el = videoEl.value
  if (el && el.srcObject !== props.video) {
    el.srcObject = props.video
    el.play().catch(() => {})
  }
})
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-[4px] border-[3px] border-ink bg-win-dark outline-[3px] transition-[outline-color]"
    :class="[speaking ? 'outline-nes-green' : 'outline-paper', large ? 'h-full w-full' : 'h-20 w-28 shrink-0 sm:h-28 sm:w-40']"
  >
    <video
      v-show="showVideo && video"
      ref="videoEl"
      autoplay
      playsinline
      muted
      class="h-full w-full"
      :class="[contain ? 'object-contain bg-black' : 'object-cover', mirrored ? '-scale-x-100' : '']"
    />
    <div
      v-if="!showVideo || !video"
      class="flex h-full w-full items-center justify-center bg-[repeating-conic-gradient(#26307e_0_25%,#1e2668_0_50%)] bg-[length:16px_16px]"
    >
      <PixelAvatar :look="look" :walk="speaking" :scale="large ? 6 : 3" />
    </div>
    <div class="absolute bottom-1 left-1 flex max-w-[90%] items-center gap-1 rounded-[2px] border-2 border-ink bg-paper px-1.5 text-xs font-semibold leading-5 text-ink">
      <span v-if="!micOn && !label" class="text-nes-red" :title="t('media.tile.micOff')">✕</span>
      <span v-if="muted" class="text-nes-red" :title="t('media.tile.mutedByYou')">🔇</span>
      <span class="truncate">{{ label ?? name }}</span>
    </div>
    <button
      v-if="mutable"
      class="px-btn absolute right-1 top-1 p-0.5 text-xs"
      :class="muted ? 'px-btn-red flex' : 'hidden group-hover:flex pointer-coarse:flex'"
      :title="muted ? t('media.tile.unmute') : t('media.tile.mute')"
      @click.stop="emit('toggleMute')"
    >
      <AppIcon :name="muted ? 'volume-x' : 'volume'" />
    </button>
  </div>
</template>
