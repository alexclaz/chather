<script setup lang="ts">
defineProps<{ unread: number }>()
const emit = defineEmits<{ settings: [], logout: [] }>()
const { state, setMicMode, requestCam, toggleScreen, setStatus, sendEmote } = useOffice()
const { label } = useKeybinds()
const { t } = useT()
const { user } = useUserSession()
const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'superadmin')

const me = computed(() => state.players[state.selfId])
const zone = computed(() => (me.value ? zoneAt(me.value.x, me.value.y) : null))
const placeLabel = computed(() => {
  const p = me.value
  if (!p) return ''
  const desk = deskZoneAt(p.x, p.y)
  if (desk) {
    const claim = state.desks[desk.id]
    if (!claim) return t('media.place.deskFree')
    return claim.userId === p.userId ? t('media.place.deskMine') : t('media.place.deskOf', { name: claim.name.split(' ')[0]! })
  }
  return zone.value ? t(zone.value.labelKey) : t('media.place.corridor')
})
const online = computed(() => Object.keys(state.players).length)

const STATUS = computed<Array<{ key: PresenceStatus, label: string, color: string, hint: string }>>(() => [
  { key: 'available', label: t('media.status.available'), color: 'bg-nes-green', hint: t('media.status.available.hint') },
  { key: 'busy', label: t('media.status.busy'), color: 'bg-nes-red', hint: t('media.status.busy.hint') },
  { key: 'away', label: t('media.status.away'), color: 'bg-nes-yellow', hint: t('media.status.away.hint') },
  { key: 'offline', label: t('media.status.offline'), color: 'bg-paper-dark', hint: t('media.status.offline.hint') },
])

const MIC_MODES = computed<Array<{ key: MicMode, label: string, hint: string }>>(() => [
  { key: 'ptt', label: t('media.mic.ptt'), hint: t('media.mic.ptt.hint', { key: label('pushToTalk') }) },
  { key: 'open', label: t('media.mic.open'), hint: t('media.mic.open.hint') },
  { key: 'off', label: t('media.mic.off'), hint: t('media.mic.off.hint') },
])

/** Menu open on the bar (status, microphone or "more", which groups the extra buttons on small screens). */
const menu = ref<'status' | 'mic' | 'more' | null>(null)

function togglePeople() {
  state.sidePanel = state.sidePanel === 'people' ? null : 'people'
}

function emote(e: Emote) {
  sendEmote(e)
  state.emojiOpen = false
}

function pickStatus(s: PresenceStatus) {
  setStatus(s)
  menu.value = null
}

function pickMic(m: MicMode) {
  setMicMode(m)
  menu.value = null
}

const dmUnreadTotal = computed(() => Object.values(state.dmUnread).reduce((a, b) => a + b, 0))
const micLive = computed(() => state.micMode === 'open' || state.pttActive)
const micBadge = computed(() => {
  if (state.micMode === 'off') return t('media.mic.badge.off')
  if (state.micMode === 'open') return t('media.mic.badge.open')
  return state.pttActive ? t('media.mic.badge.talking') : t('media.mic.badge.ptt', { key: label('pushToTalk') })
})

const currentStatus = computed(() => STATUS.value.find(s => s.key === state.status)!)
const btn = 'px-btn relative h-10 w-10 sm:h-11 sm:w-11'
/** Buttons that, on small screens, leave the bar and move to the "more" menu. */
const wide = 'hidden sm:inline-flex'
const moreItem = 'flex w-full items-center gap-2 rounded px-2 py-2 text-left font-bold hover:bg-paper-dark'

function fromMore(fn: () => void) {
  menu.value = null
  fn()
}
</script>

<template>
  <div class="px-window pointer-events-auto flex items-center gap-1 px-2 py-2 sm:gap-2.5 sm:px-3 sm:py-2.5">
    <button class="hidden items-center gap-2 rounded px-1 hover:bg-white/10 sm:flex" :title="t('media.bar.editAvatar')" @click="emit('settings')">
      <div class="flex h-12 w-10 items-end justify-center overflow-hidden">
        <PixelAvatar v-if="me" :look="me" :scale="2" />
      </div>
      <span class="hidden text-left leading-tight sm:block">
        <span class="block max-w-32 truncate text-base font-bold">{{ me?.name }}</span>
        <span class="block font-pixel text-[8px] uppercase text-nes-yellow">{{ placeLabel }}</span>
      </span>
    </button>

    <!-- Closes the menus when clicking outside -->
    <div v-if="menu" class="fixed inset-0 z-10" @click="menu = null" />

    <div class="relative">
      <button
        class="px-btn h-10 gap-2 px-2.5 text-sm font-semibold sm:h-11 sm:px-3"
        :class="menu === 'status' && 'px-btn-blue'"
        :title="t('media.bar.statusTitle', { label: currentStatus.label, hint: currentStatus.hint })"
        @click="menu = menu === 'status' ? null : 'status'"
      >
        <span class="h-3 w-3 border-2 border-ink" :class="currentStatus.color" />
        <span class="hidden md:inline">{{ currentStatus.label }}</span>
      </button>
      <div v-if="menu === 'status'" class="px-paper absolute bottom-16 left-0 z-20 w-64 max-w-[calc(100vw-2rem)] space-y-1 p-1.5">
        <button
          v-for="s in STATUS"
          :key="s.key"
          class="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-paper-dark"
          :class="state.status === s.key && 'bg-paper-dark'"
          @click="pickStatus(s.key)"
        >
          <span class="h-3 w-3 shrink-0 border-2 border-ink" :class="s.color" />
          <span class="leading-tight">
            <span class="block font-bold">{{ s.label }}</span>
            <span class="block text-xs text-ink/60">{{ s.hint }}</span>
          </span>
        </button>
      </div>
    </div>

    <div class="mx-1 hidden h-9 w-[3px] bg-paper/30 sm:block" />

    <div class="relative">
      <button
        :class="[btn, state.micMode === 'off' ? 'px-btn-red' : micLive ? 'px-btn-green' : 'px-btn-yellow']"
        :title="t('media.bar.micMode')"
        @click="menu = menu === 'mic' ? null : 'mic'"
      >
        <AppIcon :name="micLive ? 'mic' : 'mic-off'" />
        <span
          class="absolute -bottom-2.5 whitespace-nowrap rounded-sm border-2 border-ink px-0.5 font-pixel text-[6px] leading-3"
          :class="state.micMode === 'off' ? 'bg-nes-red text-white' : micLive ? 'bg-nes-green text-white' : 'bg-nes-yellow text-ink'"
        >
          {{ micBadge }}
        </span>
      </button>
      <div v-if="menu === 'mic'" class="px-paper absolute bottom-16 left-1/2 z-20 w-60 -translate-x-1/2 space-y-1 p-1.5">
        <button
          v-for="m in MIC_MODES"
          :key="m.key"
          class="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-paper-dark"
          :class="state.micMode === m.key && 'bg-paper-dark'"
          @click="pickMic(m.key)"
        >
          <AppIcon :name="m.key === 'off' ? 'mic-off' : 'mic'" />
          <span class="leading-tight">
            <span class="block font-bold">{{ m.label }}</span>
            <span class="block text-xs text-ink/60">{{ m.hint }}</span>
          </span>
        </button>
      </div>
    </div>
    <button :class="[btn, !state.local.cam && 'px-btn-red']" :title="state.local.cam ? t('media.bar.camOff', { key: label('toggleCam') }) : t('media.bar.camOn', { key: label('toggleCam') })" @click="requestCam(!state.local.cam)">
      <AppIcon :name="state.local.cam ? 'video' : 'video-off'" />
    </button>
    <button :class="[btn, wide, state.local.screen && 'px-btn-green']" :title="state.local.screen ? t('media.bar.screenStop') : t('media.bar.screenShare')" @click="toggleScreen()">
      <AppIcon name="monitor" />
    </button>

    <div class="relative">
      <button :class="[btn, state.emojiOpen && 'px-btn-blue']" :title="t('media.bar.reactions', { key: label('emoji') })" @click="state.emojiOpen = !state.emojiOpen">
        <AppIcon name="smile" />
      </button>
      <div v-if="state.emojiOpen" class="px-paper absolute bottom-16 left-1/2 grid w-max -translate-x-1/2 grid-cols-4 gap-1 p-2">
        <button v-for="(e, i) in EMOTES" :key="e" class="relative flex h-11 w-11 items-center justify-center rounded text-2xl leading-none hover:bg-paper-dark" :title="t('media.bar.reactionKey', { n: i + 1 })" @click="emote(e)">
          {{ e }}
          <span class="absolute bottom-0 right-0.5 font-pixel text-[7px] text-ink/60">{{ i + 1 }}</span>
        </button>
      </div>
    </div>

    <div class="mx-1 hidden h-9 w-[3px] bg-paper/30 sm:block" />

    <button :class="[btn, state.chatOpen && 'px-btn-blue']" :title="t('media.bar.chat', { key: label('chat') })" @click="state.chatOpen = !state.chatOpen">
      <AppIcon name="chat" />
      <span v-if="unread" class="absolute -right-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[8px] leading-4 text-white">{{ unread > 99 ? '99' : unread }}</span>
    </button>
    <button :class="[btn, state.sidePanel === 'people' && 'px-btn-blue']" :title="t('media.bar.people', { key: label('people') })" @click="togglePeople">
      <AppIcon name="users" />
      <span class="absolute -right-2 -top-2 border-2 border-ink bg-nes-yellow px-1 font-pixel text-[8px] leading-4 text-ink">{{ online }}</span>
      <span v-if="dmUnreadTotal" class="absolute -left-2 -top-2 border-2 border-ink bg-nes-red px-1 font-pixel text-[8px] leading-4 text-white" :title="t('media.bar.dmUnread')">{{ dmUnreadTotal > 99 ? '99' : dmUnreadTotal }}</span>
    </button>
    <NuxtLink v-if="isAdmin" to="/admin" :class="[btn, wide]"   :title="t('media.bar.admin')">🛡</NuxtLink>
    <button :class="[btn, wide]"   :title="t('media.bar.settings')" @click="emit('settings')">
      <AppIcon name="settings" />
    </button>
    <button :class="[btn, wide, 'px-btn-red']" :title="t('media.bar.logout')" @click="emit('logout')">
      <AppIcon name="logout" />
    </button>

    <!-- Small screens: screen share, admin, settings and leave live in this menu -->
    <div class="relative sm:hidden">
      <button :class="[btn, menu === 'more' && 'px-btn-blue']" :title="t('media.bar.more')" @click="menu = menu === 'more' ? null : 'more'">
        <AppIcon name="more" />
      </button>
      <div v-if="menu === 'more'" class="px-paper absolute bottom-16 right-0 z-20 w-56 space-y-1 p-1.5">
        <div class="flex items-center gap-2 border-b-2 border-ink/15 px-2 pb-1.5">
          <div class="flex h-12 w-8 items-end justify-center overflow-hidden">
            <PixelAvatar v-if="me" :look="me" :scale="2" />
          </div>
          <span class="min-w-0 leading-tight">
            <span class="block truncate font-bold">{{ me?.name }}</span>
            <span class="block font-pixel text-[8px] uppercase text-ink/60">{{ placeLabel }}</span>
          </span>
        </div>
        <button :class="[moreItem, state.local.screen && 'bg-nes-green/30']" @click="fromMore(toggleScreen)">
          <AppIcon name="monitor" /> {{ state.local.screen ? t('media.bar.screenStop') : t('media.bar.screenShare') }}
        </button>
        <NuxtLink v-if="isAdmin" to="/admin" :class="moreItem" @click="menu = null">{{ t('media.bar.adminMenu') }}</NuxtLink>
        <button :class="moreItem" @click="fromMore(() => emit('settings'))">
          <AppIcon name="settings" /> {{ t('media.bar.settings') }}
        </button>
        <button :class="[moreItem, 'text-nes-red']" @click="fromMore(() => emit('logout'))">
          <AppIcon name="logout" /> {{ t('media.bar.logout') }}
        </button>
      </div>
    </div>
  </div>
</template>
