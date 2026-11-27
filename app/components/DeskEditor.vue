<script setup lang="ts">
import type { MessageKey } from '#shared/i18n'
const emit = defineEmits<{ close: [] }>()
const { t } = useT()
/** Option names come from shared lists (index saved in the database); translation is by index. */
const on = (group: string, i: number) => t(`desk.${group}.${i}` as MessageKey)
const { state, myDeskId, setDeskStyle } = useOffice()

const desk = computed(() => deskById(myDeskId() ?? ''))
const claim = computed(() => (desk.value ? state.desks[desk.value.id] : undefined))
const style = ref<DeskStyle>(normalizeDeskStyle(claim.value?.style))
const preview = ref<HTMLCanvasElement>()
const SCALE = 5

function paint() {
  const c = preview.value
  const d = desk.value
  if (!c || !d || !claim.value) return
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.drawImage(renderClaimedDesk(d, style.value, claim.value.color), 0, 0, c.width, c.height)
}
watch(style, paint, { deep: true })
onMounted(paint)

function save() {
  setDeskStyle(style.value)
  emit('close')
}

const tab = ref<'mesa' | 'cadeira' | 'tapete' | 'enfeites'>('mesa')
const TABS = ['mesa', 'cadeira', 'tapete', 'enfeites'] as const

const opt = 'px-btn px-2 py-1 text-sm'
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('close')">
    <div class="px-window max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] w-full max-w-2xl space-y-4 overflow-y-auto p-4 sm:p-6">
      <div class="flex items-center justify-between">
        <h2 class="px-title text-sm">{{ t('desk.editor.title') }}</h2>
        <button type="button" class="px-btn px-btn-red p-0.5" @click="emit('close')"><AppIcon name="x" /></button>
      </div>

      <p v-if="!desk" class="text-paper/80">{{ t('desk.editor.noDesk', { key: keyLabel(useKeybinds().binds.interact) }) }}</p>

      <template v-else>
        <div class="px-paper flex justify-center bg-[#6a7a98] p-3">
          <canvas ref="preview" :width="PX * 4 * SCALE" :height="PX * 2 * SCALE" class="pixelated h-auto max-w-full" />
        </div>

        <div class="grid grid-cols-4 gap-1.5">
          <button
            v-for="tb in TABS"
            :key="tb"
            type="button"
            class="px-btn py-1 font-pixel text-[8px] uppercase"
            :class="tab === tb && 'px-btn-blue'"
            @click="tab = tb"
          >
            {{ t(`desk.tab.${tb}`) }}
          </button>
        </div>

        <div v-if="tab === 'mesa'" class="space-y-3">
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.finish') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(f, i) in DESK_FINISHES" :key="f.name" :class="[opt, style.finish === i && 'px-btn-blue']" @click="style.finish = i">
                <span class="h-3 w-3 border-2 border-ink" :style="{ backgroundColor: f.top }" />{{ on('finish', i) }}
              </button>
            </div>
          </div>
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.shape') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(f, i) in DESK_SHAPES" :key="f" :class="[opt, style.shape === i && 'px-btn-blue']" @click="style.shape = i">{{ on('shape', i) }}</button>
            </div>
          </div>
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.monitor') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(m, i) in MONITOR_TYPES" :key="m" :class="[opt, style.monitor === i && 'px-btn-blue']" @click="style.monitor = i">{{ on('monitor', i) }}</button>
            </div>
          </div>
        </div>

        <div v-else-if="tab === 'cadeira'" class="space-y-3">
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.model') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(m, i) in CHAIR_MODELS" :key="m" :class="[opt, style.chairModel === i && 'px-btn-blue']" @click="style.chairModel = i">{{ on('chairModel', i) }}</button>
            </div>
          </div>
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.color') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(c, i) in CHAIR_COLORS" :key="c.name" :class="[opt, style.chair === i && 'px-btn-blue']" @click="style.chair = i">
                <span class="h-3 w-3 border-2 border-ink" :style="{ backgroundColor: c.color }" />{{ on('chair', i) }}
              </button>
            </div>
          </div>
        </div>

        <div v-else-if="tab === 'tapete'" class="space-y-3">
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.pattern') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(r, i) in RUG_STYLES" :key="r.name" :class="[opt, style.rug === i && 'px-btn-blue']" @click="style.rug = i">{{ on('rug', i) }}</button>
            </div>
          </div>
          <div v-if="style.rug">
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.shape') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(f, i) in RUG_SHAPES" :key="f" :class="[opt, style.rugShape === i && 'px-btn-blue']" @click="style.rugShape = i">{{ on('rugShape', i) }}</button>
            </div>
          </div>
        </div>

        <div v-else class="space-y-3">
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.decorLeft') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(d, i) in DESK_DECOR" :key="d" :class="[opt, style.decorLeft === i && 'px-btn-blue']" @click="style.decorLeft = i">{{ on('decor', i) }}</button>
            </div>
          </div>
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.decorRight') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(d, i) in DESK_DECOR" :key="d" :class="[opt, style.decor === i && 'px-btn-blue']" @click="style.decor = i">{{ on('decor', i) }}</button>
            </div>
          </div>
          <div>
            <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('desk.editor.plant') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button v-for="(pl, i) in PLANT_STYLES" :key="pl" :class="[opt, style.plant === i && 'px-btn-blue']" @click="style.plant = i">{{ on('plant', i) }}</button>
            </div>
          </div>
        </div>

        <button class="px-btn px-btn-green w-full py-3 font-pixel text-xs" @click="save">{{ t('desk.editor.save') }}</button>
      </template>
    </div>
  </div>
</template>
