<script setup lang="ts">
const props = withDefaults(defineProps<{
  look: AvatarLook
  dir?: Dir
  walk?: boolean
  scale?: number
}>(), { dir: 'down', walk: false, scale: 3 })

const el = ref<HTMLCanvasElement>()
const frame = ref(0)
let timer: ReturnType<typeof setInterval> | null = null
const FRAMES = [1, 0, 2, 0]

function paint() {
  const c = el.value
  if (!c) return
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.drawImage(characterSprite(props.look, props.dir, frame.value), 0, 0)
}

function setWalking(on: boolean) {
  if (timer) clearInterval(timer)
  timer = null
  frame.value = 0
  if (on) {
    let i = 0
    timer = setInterval(() => {
      frame.value = FRAMES[i++ % 4]!
    }, 160)
  }
}

// Browser only: canvas and timers don't exist in SSR
watch(() => props.walk, setWalking)
watch(() => [props.look, props.dir, frame.value], paint, { deep: true })
onMounted(() => {
  setWalking(props.walk)
  paint()
})
onBeforeUnmount(() => timer && clearInterval(timer))
</script>

<template>
  <canvas
    ref="el"
    :width="CHAR_W"
    :height="CHAR_H"
    class="pixelated shrink-0"
    :style="{ width: `${CHAR_W * scale}px`, height: `${CHAR_H * scale}px` }"
  />
</template>
