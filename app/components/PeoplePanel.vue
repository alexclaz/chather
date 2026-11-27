<script setup lang="ts">
const emit = defineEmits<{ close: [], customizeDesk: [], readNotes: [], guilds: [] }>()
const { t, locale } = useT()
const { state, walkTo, myDeskId, setDeskLocked, toggleMute, openDm, sendChat } = useOffice()
const { binds, label } = useKeybinds()

const myDesk = computed(() => deskById(myDeskId() ?? ''))
const myClaim = computed(() => (myDesk.value ? state.desks[myDesk.value.id] : undefined))

const STATUS_DOT: Record<PresenceStatus, string> = { available: 'bg-nes-green', busy: 'bg-nes-red', away: 'bg-nes-yellow', offline: 'bg-paper-dark' }

const STATUS_LABEL = computed<Record<PresenceStatus, string>>(() => ({
  available: t('social.status.available'),
  busy: t('social.status.busy'),
  away: t('social.status.away'),
  offline: t('social.status.offline'),
}))

/** Status of everyone in the room; anyone not connected shows as offline. */
function statusOf(userId: number): PresenceStatus {
  return Object.values(state.players).find(p => p.userId === userId)?.status ?? 'offline'
}

const people = computed(() =>
  Object.values(state.players)
    .map(p => ({ ...p, zone: zoneAt(p.x, p.y), self: p.id === state.selfId, linked: !!state.remote[p.id], muted: state.muted.includes(p.userId) }))
    // you first, then everyone else
    .sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name)),
)

const tab = computed({ get: () => state.peopleTab, set: (v: 'online' | 'direct') => { state.peopleTab = v } })
const myUserId = computed(() => state.players[state.selfId]?.userId)
const unreadTotal = computed(() => Object.values(state.dmUnread).reduce((a, b) => a + b, 0))

/** Direct conversations (most recent first), built from the history and what arrived live. */
const conversations = computed(() => {
  const byPeer = new Map<number, { userId: number, name: string, last: ChatMessage }>()
  for (const m of state.messages) {
    if (m.scope !== 'dm') continue
    const mine = m.userId === myUserId.value
    const userId = mine ? m.to! : m.userId
    byPeer.set(userId, { userId, name: mine ? (m.toName ?? '?') : m.name, last: m })
  }
  return [...byPeer.values()].sort((a, b) => b.last.at - a.last.at)
})

const thread = computed(() => {
  const peer = state.dmWith?.userId
  return peer ? state.messages.filter(m => m.scope === 'dm' && (m.userId === peer || m.to === peer)).slice(-100) : []
})

const text = ref('')
const list = ref<HTMLUListElement>()

function submit() {
  if (!text.value.trim() || !state.dmWith) return
  sendChat('dm', text.value, state.dmWith.userId)
  text.value = ''
}

function time(at: number) {
  return new Date(at).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
}

async function scrollDown() {
  await nextTick()
  list.value?.scrollTo({ top: list.value.scrollHeight })
}
watch(() => thread.value.length, () => {
  // I'm looking at the conversation: whatever arrived is already read
  if (state.dmWith && tab.value === 'direct') delete state.dmUnread[state.dmWith.userId]
  scrollDown()
}, { immediate: true })
watch([tab, () => state.dmWith], scrollDown)
</script>

<template>
  <!-- Phone: covers the screen (there would be no room next to the map); from sm up it becomes a side column -->
  <aside class="px-window pointer-events-auto absolute inset-x-2 top-[calc(env(safe-area-inset-top)+0.5rem)] bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-30 flex flex-col overflow-hidden sm:static sm:m-3 sm:w-80">
    <header class="flex items-center justify-between border-b-[3px] border-paper/30 px-4 py-3">
      <h2 class="px-title text-xs">{{ t('social.people.title') }}</h2>
      <button class="px-btn px-btn-red p-0.5" :title="t('social.people.close', { key: label('people') })" @click="emit('close')"><AppIcon name="x" /></button>
    </header>
    <div class="space-y-2 px-3 pt-3">
      <div v-if="myDesk" class="flex gap-2">
        <button class="px-btn px-btn-blue flex-1 py-2 text-sm font-semibold" @click="walkTo(myDesk.x, myDesk.y, true)">
          {{ t('social.people.gotoDesk') }}
        </button>
        <button
          class="px-btn px-2 text-sm"
          :title="myClaim?.locked ? t('social.people.deskLocked') : t('social.people.deskOpen')"
          @click="setDeskLocked(!myClaim?.locked)"
        >
          {{ myClaim?.locked ? '🔒' : '🔓' }}
        </button>
        <button class="px-btn px-2 text-sm" :title="t('social.people.customize')" @click="emit('customizeDesk')">🎨</button>
        <button class="px-btn relative px-2 text-sm" :title="t('social.people.notes')" @click="emit('readNotes')">
          📝
          <span v-if="myClaim?.notes" class="absolute -right-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[7px] leading-4 text-white">{{ myClaim.notes }}</span>
        </button>
      </div>
      <p v-else class="text-center text-sm text-paper/70">
        {{ t('social.people.claimHint', { key: keyLabel(binds.interact) }) }}
      </p>
      <button class="px-btn w-full py-1.5 text-sm font-semibold" :title="t('social.people.guildsTitle', { key: label('guilds') })" @click="emit('guilds')">{{ t('social.people.guilds') }}</button>
      <div class="grid grid-cols-2 gap-1.5">
        <button class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'online' && 'px-btn-blue'" @click="tab = 'online'">
          {{ t('social.people.online', { n: people.length }) }}
        </button>
        <button class="px-btn relative py-1.5 text-sm font-semibold" :class="tab === 'direct' && 'px-btn-blue'" @click="tab = 'direct'">
          {{ t('social.people.direct') }}
          <span v-if="unreadTotal" class="absolute -right-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[7px] leading-4 text-white">{{ unreadTotal }}</span>
        </button>
      </div>
    </div>

    <ul v-if="tab === 'online'" class="flex-1 space-y-2 overflow-y-auto p-3">
      <li v-for="p in people" :key="p.id" class="group px-paper flex items-center gap-3 px-2 py-1.5">
        <div class="relative flex h-12 w-8 items-end justify-center">
          <PixelAvatar :look="p" :scale="2" />
          <span class="absolute -right-1 bottom-0 h-3 w-3 border-2 border-ink" :class="STATUS_DOT[p.status]" />
        </div>
        <div class="min-w-0 flex-1 leading-tight">
          <p class="truncate font-bold">
            {{ p.name }} <span v-if="p.self" class="font-normal text-ink/60">{{ t('social.people.you') }}</span>
          </p>
          <p class="truncate text-sm text-ink/70">
            {{ p.zone ? t(p.zone.labelKey) : t('social.people.hallway') }}
            <span v-if="p.linked" class="font-semibold text-nes-green">{{ t('social.people.linked') }}</span>
            <span v-if="!p.mic" class="text-nes-red">{{ t('social.people.mic') }}</span>
            <span v-if="p.muted" class="font-semibold text-nes-red">{{ t('social.people.muted') }}</span>
            <span v-if="p.screen" class="text-nes-blue">{{ t('social.people.screen') }}</span>
          </p>
        </div>
        <template v-if="!p.self">
          <button
            class="px-btn p-1"
            :class="p.muted ? 'px-btn-red flex' : 'hidden group-hover:flex pointer-coarse:flex'"
            :title="p.muted ? t('social.people.unmute') : t('social.people.mute')"
            @click="toggleMute(p.userId)"
          >
            <AppIcon :name="p.muted ? 'volume-x' : 'volume'" />
          </button>
          <button class="px-btn px-btn-blue hidden p-1 group-hover:flex pointer-coarse:flex" :title="t('social.people.walkTo')" @click="walkTo(p.x, p.y)">
            <AppIcon name="map-pin" />
          </button>
          <button class="px-btn p-1" :title="t('social.people.dmTo', { name: p.name })" @click="openDm(p.userId, p.name)"><AppIcon name="chat" /></button>
        </template>
      </li>
    </ul>

    <template v-else-if="state.dmWith">
      <div class="flex items-center gap-2 border-b-[3px] border-paper/30 px-3 py-2">
        <button class="px-btn px-2 py-0.5 text-sm font-semibold" :title="t('social.people.back')" @click="openDm(0, '')">←</button>
        <span class="h-3 w-3 shrink-0 border-2 border-ink" :class="STATUS_DOT[statusOf(state.dmWith.userId)]" :title="STATUS_LABEL[statusOf(state.dmWith.userId)]" />
        <p class="min-w-0 flex-1 truncate font-bold text-paper">{{ state.dmWith.name }}</p>
        <span class="text-sm text-paper/70">{{ STATUS_LABEL[statusOf(state.dmWith.userId)] }}</span>
      </div>
      <ul ref="list" class="flex-1 space-y-2 overflow-y-auto p-3">
        <p v-if="!thread.length" class="mt-6 text-center text-sm text-paper/70">{{ t('social.people.dmPrivate', { name: state.dmWith.name }) }}</p>
        <li v-for="m in thread" :key="m.id" class="flex" :class="m.userId === myUserId && 'justify-end'">
          <div class="px-paper max-w-[85%] px-2 py-1 leading-snug" :class="m.userId === myUserId && 'bg-[#d6e6ff]'">
            <p class="whitespace-pre-wrap break-words">{{ m.text }}</p>
            <p class="text-right font-pixel text-[7px] text-ink/50">{{ time(m.at) }}</p>
          </div>
        </li>
      </ul>
      <form class="flex gap-2 border-t-[3px] border-paper/30 p-3" @submit.prevent="submit">
        <input
          v-model="text"
          maxlength="1000"
          class="min-w-0 flex-1 border-2 border-ink bg-paper px-2 py-1 text-base text-ink outline-none sm:text-sm focus:border-nes-blue"
          :placeholder="t('social.people.dmPlaceholder', { name: state.dmWith.name })"
        >
        <button class="px-btn px-btn-blue p-1" :title="t('social.chat.send')"><AppIcon name="send" /></button>
      </form>
    </template>

    <ul v-else class="flex-1 space-y-2 overflow-y-auto p-3">
      <p v-if="!conversations.length" class="mt-6 text-center text-sm text-paper/70">
        {{ t('social.people.noConvos') }}
      </p>
      <li v-for="c in conversations" :key="c.userId">
        <button class="px-paper flex w-full items-center gap-3 px-3 py-2 text-left" @click="openDm(c.userId, c.name)">
          <span class="h-3 w-3 shrink-0 border-2 border-ink" :class="STATUS_DOT[statusOf(c.userId)]" :title="STATUS_LABEL[statusOf(c.userId)]" />
          <div class="min-w-0 flex-1 leading-tight">
            <p class="truncate font-bold">{{ c.name }}</p>
            <p class="truncate text-sm text-ink/70">{{ c.last.userId === myUserId ? t('social.people.youPrefix') : '' }}{{ c.last.text }}</p>
          </div>
          <span v-if="state.dmUnread[c.userId]" class="border-2 border-ink bg-nes-red px-1 font-pixel text-[7px] leading-4 text-white">{{ state.dmUnread[c.userId] }}</span>
        </button>
      </li>
    </ul>
  </aside>
</template>
