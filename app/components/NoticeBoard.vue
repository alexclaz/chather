<script setup lang="ts">
const { state, postNotice, deleteNotice } = useOffice()
const { t, locale } = useT()
const text = ref('')
const color = ref<string>(NOTE_COLORS[0])
const sending = ref(false)
const error = ref('')
const myUserId = computed(() => state.players[state.selfId]?.userId)
const near = computed(() => {
  const me = state.players[state.selfId]
  return !!me && nearNoticeBoard(me.x, me.y)
})

function close() {
  state.boardOpen = false
}

async function submit() {
  if (!text.value.trim()) return
  sending.value = true
  error.value = ''
  try {
    await postNotice(text.value, color.value)
    text.value = ''
  }
  catch (e: any) {
    error.value = e?.data?.message ?? t('social.board.postFailed')
  }
  finally {
    sending.value = false
  }
}

async function remove(id: number) {
  try {
    await deleteNotice(id)
  }
  catch { /* already removed */ }
}

function when(at: number) {
  return new Date(at).toLocaleString(locale.value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Moved away from the board: closes
watch(near, (v) => {
  if (!v) close()
})

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="close">
    <div class="px-window flex max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col gap-3 p-4 sm:gap-4 sm:p-5">
      <div class="flex items-center justify-between">
        <h2 class="px-title text-sm">{{ t('social.board.title') }}</h2>
        <button type="button" class="px-btn px-btn-red p-0.5" @click="close"><AppIcon name="x" /></button>
      </div>

      <div class="min-h-40 flex-1 overflow-y-auto rounded border-[3px] border-ink bg-[#c89a5a] bg-[radial-gradient(#a87c42_1px,transparent_1px)] bg-[length:6px_6px] p-3 sm:p-4">
        <p v-if="!state.notices.length" class="mt-10 text-center font-semibold text-ink/70">{{ t('social.board.empty') }}</p>
        <div class="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          <div
            v-for="(n, i) in state.notices"
            :key="n.id"
            class="relative border-2 border-ink/40 p-3 pt-4 text-ink shadow-[3px_3px_0_rgba(28,24,48,0.35)]"
            :class="i % 2 ? 'rotate-1' : '-rotate-1'"
            :style="{ backgroundColor: n.color }"
          >
            <span class="absolute left-1/2 top-1 h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-ink bg-nes-red" />
            <p class="whitespace-pre-wrap break-words text-[15px] leading-snug">{{ n.text }}</p>
            <div class="mt-2 flex items-center justify-between text-xs text-ink/60">
              <span>— {{ n.name }} · {{ when(n.at) }}</span>
              <button v-if="n.userId === myUserId" class="font-semibold text-nes-red hover:underline" @click="remove(n.id)">{{ t('social.board.remove') }}</button>
            </div>
          </div>
        </div>
      </div>

      <form class="flex flex-col gap-2 sm:flex-row sm:items-end" @submit.prevent="submit">
        <textarea v-model="text" maxlength="500" rows="2" class="px-input flex-1 resize-none" :placeholder="t('social.board.placeholder')" />
        <div class="flex items-center gap-2">
          <button
            v-for="c in NOTE_COLORS"
            :key="c"
            type="button"
            class="h-6 w-6 border-[3px] border-ink"
            :class="color === c && 'outline-2 outline-offset-1 outline-paper'"
            :style="{ backgroundColor: c }"
            @click="color = c"
          />
          <button :disabled="sending || !text.trim()" class="px-btn px-btn-green px-3 py-2 text-sm font-semibold">{{ t('social.board.pin') }}</button>
        </div>
      </form>
      <p v-if="error" class="px-paper px-3 py-1 text-sm !text-nes-red">{{ error }}</p>
    </div>
  </div>
</template>
