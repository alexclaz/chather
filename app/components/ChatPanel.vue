<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useT()
const { state, sendChat } = useOffice()
const scope = ref<Exclude<ChatScope, 'dm'>>('nearby')
const text = ref('')
const list = ref<HTMLDivElement>()
const input = ref<HTMLInputElement>()
const focused = ref(false)

const me = computed(() => state.players[state.selfId])
const nearbyCount = computed(() => Object.keys(state.remote).length)
const messages = computed(() => state.messages.filter(m => m.scope === scope.value).slice(-80))

const TABS: Array<{ scope: Exclude<ChatScope, 'dm'>, label: () => string }> = [
  { scope: 'nearby', label: () => t('social.chat.tab.nearby', { n: nearbyCount.value }) },
  { scope: 'guild', label: () => (me.value?.guild ? `[${me.value.guild.tag}]` : t('social.chat.tab.guild')) },
  { scope: 'global', label: () => t('social.chat.tab.all') },
]

const placeholder = computed(() => ({
  nearby: t('social.chat.ph.nearby'),
  guild: me.value?.guild ? t('social.chat.ph.guild', { name: me.value.guild.name }) : t('social.chat.ph.noGuild'),
  global: t('social.chat.ph.all'),
}[scope.value]))

const empty = computed(() => ({
  nearby: t('social.chat.empty.nearby'),
  guild: me.value?.guild ? t('social.chat.empty.guild') : t('social.chat.empty.noGuild'),
  global: t('social.chat.empty.all'),
}[scope.value]))

function submit() {
  if (!text.value.trim() || (scope.value === 'guild' && !me.value?.guild)) return
  sendChat(scope.value, text.value)
  text.value = ''
}

function time(at: number) {
  return new Date(at).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
}

async function scrollDown() {
  await nextTick()
  list.value?.scrollTo({ top: list.value.scrollHeight })
}
watch(() => messages.value.length, scrollDown, { immediate: true })
watch(scope, scrollDown)

// Chat key (T by default): focuses the field
watch(() => state.chatFocusAt, () => nextTick(() => input.value?.focus()))
onMounted(() => {
  if (Date.now() - state.chatFocusAt < 500) input.value?.focus()
})

/** Enter also focuses the chat (like in games); Esc gives control back to the character. */
function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  if (e.key === 'Enter' && !typing) {
    e.preventDefault()
    input.value?.focus()
  }
  else if (e.key === 'Escape' && el === input.value) {
    input.value?.blur()
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <aside
    class="group pointer-events-auto flex h-56 w-[22rem] max-w-[calc(100vw-1rem)] flex-col sm:h-72 overflow-hidden rounded border-2 transition-colors duration-200"
    :class="focused ? 'border-paper/50 bg-ink/80' : 'border-paper/15 bg-ink/40 hover:border-paper/35 hover:bg-ink/65'"
  >
    <div class="flex items-center gap-1 px-1.5 pt-1.5">
      <button
        v-for="tb in TABS"
        :key="tb.scope"
        class="min-w-0 truncate rounded-t px-2 py-0.5 font-pixel text-[8px]"
        :class="scope === tb.scope ? 'bg-paper/90 text-ink' : 'text-paper/70 hover:bg-paper/20'"
        @click="scope = tb.scope"
      >
        {{ tb.label() }}
      </button>
      <button class="ml-auto rounded p-0.5 text-paper/60 hover:bg-paper/20 hover:text-paper" :title="t('social.chat.hide')" @click="emit('close')">
        <AppIcon name="x" />
      </button>
    </div>
    <div ref="list" class="flex-1 space-y-0.5 overflow-y-auto px-2 py-1.5 text-[15px] leading-snug [text-shadow:1px_1px_0_#1c1830]">
      <p v-if="!messages.length" class="mt-6 text-center text-sm text-paper/60">{{ empty }}</p>
      <p v-for="m in messages" :key="m.id" class="break-words">
        <span class="font-pixel text-[7px] text-paper/45">{{ time(m.at) }}</span>
        <span class="ml-1.5 font-bold" :style="{ color: shade(m.color, 0.35) }">{{ m.name }}:</span>
        <span class="ml-1 whitespace-pre-wrap text-paper">{{ m.text }}</span>
      </p>
    </div>
    <form class="flex gap-1.5 p-1.5" @submit.prevent="submit">
      <input
        ref="input"
        v-model="text"
        maxlength="1000"
        class="min-w-0 flex-1 rounded border-2 border-paper/25 bg-ink/60 px-2 py-1 text-base text-paper outline-none sm:text-sm placeholder:text-paper/45 focus:border-nes-blue"
        :disabled="scope === 'guild' && !me?.guild"
        :placeholder="placeholder"
        @focus="focused = true"
        @blur="focused = false"
      >
      <button class="rounded border-2 border-paper/25 px-2 text-paper/80 hover:bg-nes-blue hover:text-white" :title="t('social.chat.send')"><AppIcon name="send" /></button>
    </form>
  </aside>
</template>
