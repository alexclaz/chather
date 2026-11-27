<script setup lang="ts">
const emit = defineEmits<{ customize: [], writeNote: [deskId: string], readNotes: [] }>()
const { state, claimDesk, releaseDesk, setDeskLocked, myDeskId } = useOffice()
const { is, label } = useKeybinds()
const { t } = useT()

const me = computed(() => state.players[state.selfId])
/** Desk whose area (strip in front of it) the person is standing in. */
const zoneDesk = computed(() => (me.value ? deskZoneAt(me.value.x, me.value.y) : null))
/** Another person's desk right next to them (you can leave a note even if it is locked). */
const nearOther = computed(() => {
  const p = me.value
  if (!p || zoneDesk.value) return null
  return DESKS.find((d) => {
    const c = state.desks[d.id]
    return c && c.userId !== p.userId && nearDesk(p.x, p.y, d)
  }) ?? null
})
const desk = computed(() => zoneDesk.value ?? nearOther.value)
const onChair = computed(() => !!desk.value && desk.value.x === me.value?.x && desk.value.y === me.value?.y)
const owner = computed(() => (desk.value ? state.desks[desk.value.id] : undefined))
const mine = computed(() => !!owner.value && owner.value.userId === me.value?.userId)
const hasOtherDesk = computed(() => {
  const id = myDeskId()
  return !!id && id !== desk.value?.id
})
const confirmRelease = ref(false)

watch(desk, () => (confirmRelease.value = false))

function primaryAction() {
  if (!desk.value) return
  if (mine.value) setDeskLocked(!owner.value!.locked)
  else if (owner.value) emit('writeNote', desk.value.id)
  else if (onChair.value) claimDesk()
}

function release() {
  if (!confirmRelease.value) {
    confirmRelease.value = true
    return
  }
  releaseDesk()
  confirmRelease.value = false
}

function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
  if (is('interact', e) && !e.repeat) primaryAction()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="desk" class="px-paper pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-3 py-2">
    <template v-if="mine">
      <span class="font-pixel text-[9px]">{{ t('desk.prompt.yours') }}</span>
      <span class="text-sm" :class="owner!.locked ? 'text-nes-red' : 'text-nes-green'">
        {{ owner!.locked ? t('desk.prompt.locked') : t('desk.prompt.open') }}
      </span>
      <button class="px-btn px-2 py-1 text-sm font-semibold" :class="owner!.locked ? 'px-btn-green' : 'px-btn-red'" @click="primaryAction">
        <kbd class="font-pixel text-[8px]">{{ label('interact') }}</kbd> {{ owner!.locked ? t('desk.prompt.unlock') : t('desk.prompt.lock') }}
      </button>
      <button class="px-btn relative px-2 py-1 text-sm font-semibold" @click="emit('readNotes')">
        {{ t('desk.prompt.notes') }}
        <span v-if="owner!.notes" class="absolute -right-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[8px] leading-4 text-white">{{ owner!.notes }}</span>
      </button>
      <button class="px-btn px-btn-blue px-2 py-1 text-sm font-semibold" @click="emit('customize')">
        {{ t('desk.prompt.customize') }}
      </button>
      <button class="px-btn px-2 py-1 text-sm" :title="confirmRelease ? '' : t('desk.prompt.releaseHint')" @click="release">
        {{ confirmRelease ? t('desk.prompt.confirm') : t('desk.prompt.release') }}
      </button>
    </template>
    <template v-else-if="owner">
      <span class="h-3 w-3 border-2 border-ink" :style="{ backgroundColor: owner.color }" />
      <span class="font-semibold">{{ t(zoneDesk ? 'desk.prompt.visiting' : 'desk.prompt.deskOf', { name: owner.name }) }}</span>
      <span v-if="zoneDesk" class="text-sm text-ink/60">{{ t('desk.prompt.private') }}</span>
      <span v-else-if="owner.locked" class="text-sm text-nes-red">🔒</span>
      <button class="px-btn px-btn-blue px-2 py-1 text-sm font-semibold" @click="primaryAction">
        <kbd class="font-pixel text-[8px]">{{ label('interact') }}</kbd> {{ t('desk.prompt.leaveNote') }}
      </button>
    </template>
    <template v-else-if="onChair">
      <span class="font-pixel text-[9px]">{{ t('desk.prompt.free') }}</span>
      <button class="px-btn px-btn-green px-2 py-1 text-sm font-semibold" @click="primaryAction">
        <kbd class="font-pixel text-[8px]">{{ label('interact') }}</kbd> {{ hasOtherDesk ? t('desk.prompt.moveHere') : t('desk.prompt.claim') }}
      </button>
    </template>
    <template v-else>
      <span class="font-pixel text-[9px]">{{ t('desk.prompt.free') }}</span>
      <span class="text-sm">{{ t('desk.prompt.sitToClaim') }}</span>
    </template>
  </div>
</template>
