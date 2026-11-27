<script setup lang="ts">
const props = withDefaults(defineProps<{
  pet: number
  petStyle?: number
  /** Walks (or flies) continuously, instead of the standing animation. */
  walk?: boolean
  right?: boolean
  scale?: number
}>(), { petStyle: 0, walk: false, right: false, scale: 3 })

const W = 16
const H = 13
const el = ref<HTMLCanvasElement>()
let raf = 0

function paint(now: number) {
  raf = requestAnimationFrame(paint)
  const c = el.value
  const def = petDef(props.pet, props.petStyle)
  if (!c) return
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, W, H)
  if (!def) return
  let rows
  if (props.walk) rows = (def.fly ?? def.walk)[Math.floor(now / (def.fly ? 140 : 160)) % 2]!
  else {
    const [a, b] = def.idleCycle
    rows = now % (a + b) < a ? def.stand : def.idle
  }
  const s = petSprite(props.pet, props.petStyle, rows, props.right)
  ctx.drawImage(s, Math.floor((W - s.width) / 2), H - s.height)
}

onMounted(() => (raf = requestAnimationFrame(paint)))
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <canvas
    ref="el"
    :width="W"
    :height="H"
    class="pixelated shrink-0"
    :style="{ width: `${W * scale}px`, height: `${H * scale}px` }"
  />
</template>
