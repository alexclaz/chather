<script setup lang="ts">
const { state, openBoard } = useOffice()
const { t } = useT()
const { is, label } = useKeybinds()
const me = computed(() => state.players[state.selfId])
const near = computed(() => !!me.value && nearNoticeBoard(me.value.x, me.value.y))
const unseen = computed(() => state.notices.filter(n => n.at > state.noticesSeenAt && n.userId !== me.value?.userId).length)

function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
  if (is('interact', e) && !e.repeat && near.value && !state.boardOpen) openBoard()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="near" class="px-paper pointer-events-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-3 py-2">
    <span class="font-pixel text-[9px]">{{ t('social.board.title') }}</span>
    <span class="text-sm text-ink/70">{{ t(state.notices.length === 1 ? 'social.board.count.one' : 'social.board.count.other', { n: state.notices.length }) }}<template v-if="unseen"> · <b class="text-nes-red">{{ t(unseen > 1 ? 'social.board.new.other' : 'social.board.new.one', { n: unseen }) }}</b></template></span>
    <button class="px-btn px-btn-blue px-2 py-1 text-sm font-semibold" @click="openBoard">
      <kbd class="font-pixel text-[8px]">{{ label('interact') }}</kbd> {{ t('social.board.open') }}
    </button>
  </div>
</template>
