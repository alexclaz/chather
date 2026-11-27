<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { clear, fetch: refreshSession } = useUserSession()
const { t } = useT()
const office = useOffice()
const { state } = office

const showSettings = ref(false)
const showDeskEditor = ref(false)
const noteDeskId = ref<string | null>(null)
const showDeskNotes = ref(false)
const focusScreen = ref<string | null>(null)
// The enlarged screen share comes in full quality; the thumbnails, light
watch(focusScreen, id => office.setScreenViewing(id === state.selfId ? null : id))
const unread = ref(0)

// Joins directly, with the last microphone mode (the camera starts off)
onMounted(() => {
  joinedAt = Date.now()
  office.start()
  // Session may be stale (role/company changed): syncs with the database
  $fetch('/api/me').then(() => refreshSession()).catch(async () => {
    await clear()
    await navigateTo('/login')
  })
})

async function rejoin() {
  office.disconnect()
  await office.start()
}

async function logout() {
  office.disconnect()
  await clear()
  await navigateTo('/login')
}

let joinedAt = 0

watch(() => state.messages.at(-1)?.id, () => {
  const last = state.messages.at(-1)
  // Ignores the history loaded on join and your own messages
  if (!last || last.at < joinedAt || state.chatOpen || last.scope === 'dm') return
  if (last.userId !== state.players[state.selfId]?.userId) unread.value++
})
watch(() => state.chatOpen, (open) => {
  if (open) unread.value = 0
})

onBeforeUnmount(() => office.disconnect())
</script>

<template>
  <div class="relative h-full w-full overflow-hidden">
    <OfficeCanvas />

    <!-- safe-area: on iPhone (installed app) the content doesn't sit under the notch or the gesture bar -->
    <div class="pointer-events-none absolute inset-0 flex pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div class="relative flex min-w-0 flex-1 flex-col items-center px-2 text-center sm:px-0">
        <div class="mt-3">
          <VideoStrip @focus-screen="focusScreen = $event" />
        </div>

        <div v-if="!state.connected && !state.kicked" class="px-paper mt-3 px-4 py-2 font-pixel text-[10px]">
          {{ t('office.connecting') }}<span class="animate-pulse">…</span>
        </div>
        <button
          v-if="state.audioLocked && state.connected"
          class="px-paper pointer-events-auto mt-3 px-4 py-2 font-semibold"
          @click="office.unlockAudio()"
        >
          {{ t('office.audioLocked') }}
        </button>
        <div v-if="state.notice" :key="state.notice.at" class="px-paper mt-3 px-4 py-2 font-semibold">
          {{ state.notice.text }}
        </div>
        <div v-if="state.mediaError" class="px-paper pointer-events-auto mt-3 flex items-center gap-2 px-3 py-2 text-sm">
          ⚠ {{ state.mediaError }}
          <button class="px-btn p-0.5" @click="state.mediaError = ''"><AppIcon name="x" /></button>
        </div>

        <div class="mt-auto mb-2 flex max-w-full flex-col items-center gap-2 text-left sm:mb-4 sm:gap-4">
          <DeskPrompt @customize="showDeskEditor = true" @write-note="noteDeskId = $event" @read-notes="showDeskNotes = true" />
          <NoticePrompt />
          <GuildBoardPrompt />
          <PaintballHud @guilds="state.guildsOpen = true" />
          <ArenaHud @guilds="state.guildsOpen = true" />
          <ControlBar
            :unread="unread"
            @settings="showSettings = true"
            @logout="logout"
          />
        </div>
      </div>

      <PeoplePanel v-if="state.sidePanel === 'people'" @guilds="state.guildsOpen = true" @close="state.sidePanel = null" @customize-desk="showDeskEditor = true" @read-notes="showDeskNotes = true" />
    </div>

    <ChatPanel v-if="state.chatOpen" class="absolute bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-2 z-30 sm:bottom-28 sm:left-3" @close="state.chatOpen = false" />
    <Hotkeys />
    <PerfPanel v-if="state.diagOpen" class="absolute left-2 top-[calc(env(safe-area-inset-top)+0.5rem)] z-40" />
    <ScreenViewer v-if="focusScreen" :id="focusScreen" @close="focusScreen = null" />
    <ProfileModal v-if="showSettings" @close="showSettings = false" />
    <CamConfirm v-if="state.camConfirm" />
    <DeskEditor v-if="showDeskEditor" @close="showDeskEditor = false" />
    <NoticeBoard v-if="state.boardOpen" />
    <DeskNoteForm v-if="noteDeskId" :desk-id="noteDeskId" @close="noteDeskId = null" />
    <DeskNotes v-if="showDeskNotes" @close="showDeskNotes = false" />
    <GuildPanel v-if="state.guildsOpen" @close="state.guildsOpen = false" />

    <div v-if="state.kicked" class="absolute inset-0 z-50 flex items-center justify-center bg-ink/80 p-4">
      <div class="px-window max-w-sm space-y-4 p-6 text-center">
        <p class="px-title text-xs leading-relaxed">{{ t('office.kicked.title') }}</p>
        <p class="text-paper/80">{{ state.kicked }}</p>
        <button class="px-btn px-btn-red w-full py-3 font-pixel text-xs" @click="rejoin">
          <span class="px-cursor">{{ t('office.kicked.useHere') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
