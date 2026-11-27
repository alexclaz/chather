<script setup lang="ts">
const { state } = useOffice()
const { t } = useT()
const { is, label } = useKeybinds()
const me = computed(() => state.players[state.selfId])
const near = computed(() => !!me.value && nearGuildBoard(me.value.x, me.value.y))

function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
  if (is('interact', e) && !e.repeat && near.value && !state.guildsOpen) state.guildsOpen = true
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="near" class="px-paper pointer-events-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-3 py-2">
    <span class="font-pixel text-[9px]">{{ t('social.guildBoard.title') }}</span>
    <span class="text-sm text-ink/70">{{ me?.guild ? `[${me.guild.tag}] ${me.guild.name}` : t('social.guildBoard.noGuild') }}</span>
    <button class="px-btn px-btn-blue px-2 py-1 text-sm font-semibold" @click="state.guildsOpen = true">
      <kbd class="font-pixel text-[8px]">{{ label('interact') }}</kbd> {{ t('social.board.open') }}
    </button>
  </div>
</template>
