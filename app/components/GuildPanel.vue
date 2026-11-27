<script setup lang="ts">
interface GuildListItem { id: number, name: string, tag: string, color: string, policy: GuildPolicy, ownerName: string | null, members: number }
interface GuildInvite { guildId: number, name: string, tag: string, color: string, invitedBy: string }
interface GuildDetail {
  guild: GuildBadge & { ownerId: number, policy: GuildPolicy }
  invites: Array<{ id: number, name: string }>
  candidates: Array<{ id: number, name: string }>
  isMember: boolean
  isOwner: boolean
  members: Array<{ id: number, name: string, color: string, online: boolean }>
  notices: Notice[]
}

const emit = defineEmits<{ close: [] }>()
/** Dynamic URLs: avoids the heavy typed-route inference of $fetch. */
const api = <T = unknown>(url: string, opts?: Record<string, unknown>) => $fetch<T>(url, opts as any)
const { state } = useOffice()
const { t, locale } = useT()
const POLICY_KEYS = ['open', 'invite', 'closed'] as const
const plural = (n: number, base: 'social.guild.members') => t(n === 1 ? `${base}.one` : `${base}.other`, { n })

const list = ref<GuildListItem[]>([])
const myGuildId = ref<number | null>(null)
const detail = ref<GuildDetail | null>(null)
const view = ref<'mine' | 'list' | 'create' | 'edit'>('list')
const error = ref('')
const busy = ref(false)
const form = reactive({ name: '', tag: '', color: AVATAR_COLORS[0] as string, policy: 'open' as GuildPolicy })
const invites = ref<GuildInvite[]>([])
const inviteUserId = ref<number | ''>('')
const note = reactive({ text: '', color: NOTE_COLORS[0] as string })
const myUserId = computed(() => state.players[state.selfId]?.userId)

async function load() {
  error.value = ''
  const res = await api<{ myGuildId: number | null, guilds: GuildListItem[], invites: GuildInvite[] }>('/api/guilds')
  list.value = res.guilds
  invites.value = res.invites
  myGuildId.value = res.myGuildId
  detail.value = res.myGuildId ? await api<GuildDetail>(`/api/guilds/${res.myGuildId}`) : null
  if (view.value === 'mine' && !detail.value) view.value = 'list'
  if (view.value === 'list' && detail.value) view.value = 'mine'
}
onMounted(load)

async function run(fn: () => Promise<unknown>) {
  busy.value = true
  error.value = ''
  try {
    await fn()
    await load()
  }
  catch (e: any) {
    error.value = e?.data?.message ?? t('social.guild.error')
  }
  finally {
    busy.value = false
  }
}

const create = () => run(async () => {
  await api('/api/guilds', { method: 'POST', body: form })
  view.value = 'mine'
})
const save = () => run(async () => {
  await api(`/api/guilds/${myGuildId.value}`, { method: 'PATCH', body: form })
  view.value = 'mine'
})
const join = (id: number) => run(async () => {
  await api(`/api/guilds/${id}/join`, { method: 'POST' })
  view.value = 'mine'
})
const leave = () => run(() => api('/api/guilds/leave', { method: 'POST' }))
const disband = () => {
  if (confirm(t('social.guild.disbandConfirm'))) run(() => api(`/api/guilds/${myGuildId.value}`, { method: 'DELETE' }))
}
const kick = (userId: number) => run(() => api(`/api/guilds/${myGuildId.value}/members/${userId}`, { method: 'DELETE' }))
const post = () => run(async () => {
  await api(`/api/guilds/${myGuildId.value}/notices`, { method: 'POST', body: note })
  note.text = ''
})
const invite = () => run(async () => {
  if (!inviteUserId.value) return
  await api(`/api/guilds/${myGuildId.value}/invites`, { method: 'POST', body: { userId: inviteUserId.value } })
  inviteUserId.value = ''
})
const cancelInvite = (userId: number) => run(() => api(`/api/guilds/${myGuildId.value}/invites/${userId}`, { method: 'DELETE' }))
const declineInvite = (guildId: number) => run(() => api(`/api/guilds/${guildId}/invites/${myUserId.value}`, { method: 'DELETE' }))
const invitedTo = (guildId: number) => invites.value.some(i => i.guildId === guildId)
const removeNote = (id: number) => run(() => api(`/api/guilds/notices/${id}`, { method: 'DELETE' }))

function startEdit() {
  if (!detail.value) return
  Object.assign(form, { name: detail.value.guild.name, tag: detail.value.guild.tag, color: detail.value.guild.color, policy: detail.value.guild.policy })
  view.value = 'edit'
}

function when(at: number) {
  return new Date(at).toLocaleString(locale.value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('close')">
    <div class="px-window flex max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col gap-3 p-4 sm:gap-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="px-title text-sm">{{ t('social.guild.title') }}</h2>
        <div class="flex flex-wrap gap-1.5">
          <button v-if="detail" class="px-btn px-2 py-1 text-sm" :class="view === 'mine' && 'px-btn-blue'" @click="view = 'mine'">{{ t('social.guild.mine') }}</button>
          <button class="px-btn px-2 py-1 text-sm" :class="view === 'list' && 'px-btn-blue'" @click="view = 'list'">{{ t('social.guild.all') }}</button>
          <button v-if="!myGuildId" class="px-btn px-2 py-1 text-sm" :class="view === 'create' && 'px-btn-blue'" @click="view = 'create'; Object.assign(form, { name: '', tag: '', color: AVATAR_COLORS[0], policy: 'open' })">{{ t('social.guild.create') }}</button>
          <button type="button" class="px-btn px-btn-red p-0.5" @click="emit('close')"><AppIcon name="x" /></button>
        </div>
      </div>

      <p v-if="error" class="px-paper px-3 py-1.5 text-sm !text-nes-red">{{ error }}</p>

      <!-- my guild -->
      <div v-if="view === 'mine' && detail" class="grid min-h-0 flex-1 gap-4 overflow-y-auto md:grid-cols-[14rem_1fr]">
        <div class="space-y-3">
          <div class="px-paper p-3 text-center">
            <div class="mx-auto mb-2 flex h-12 w-12 items-center justify-center border-[3px] border-ink font-pixel text-[10px] text-white" :style="{ backgroundColor: detail.guild.color }">
              {{ detail.guild.tag }}
            </div>
            <p class="font-bold">{{ detail.guild.name }}</p>
            <p class="text-xs text-ink/60">{{ plural(detail.members.length, 'social.guild.members') }}</p>
            <p class="mt-1 text-xs font-semibold">{{ GUILD_POLICIES[detail.guild.policy].icon }} {{ t(`social.policy.${detail.guild.policy}.label`) }}</p>
          </div>
          <div v-if="detail.isOwner && detail.guild.policy !== 'closed'" class="px-paper space-y-2 p-2">
            <p class="font-pixel text-[8px]">{{ t('social.guild.inviteTitle') }}</p>
            <div class="flex gap-1.5">
              <select v-model="inviteUserId" class="px-input min-w-0 flex-1 !px-1.5 !py-1 text-xs">
                <option value="">{{ t('social.guild.pick') }}</option>
                <option v-for="c in detail.candidates" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
              <button class="px-btn px-btn-blue px-2 text-xs font-semibold" :disabled="!inviteUserId || busy" @click="invite">{{ t('social.guild.invite') }}</button>
            </div>
            <ul v-if="detail.invites.length" class="space-y-0.5 text-xs">
              <li v-for="i in detail.invites" :key="i.id" class="flex justify-between gap-2">
                <span class="truncate">✉️ {{ i.name }}</span>
                <button class="font-semibold text-nes-red hover:underline" @click="cancelInvite(i.id)">{{ t('social.guild.cancelInvite') }}</button>
              </li>
            </ul>
          </div>
          <ul class="space-y-1">
            <li v-for="m in detail.members" :key="m.id" class="px-paper flex items-center gap-2 px-2 py-1 text-sm">
              <span class="h-2.5 w-2.5 border-2 border-ink" :class="m.online ? 'bg-nes-green' : 'bg-paper-dark'" />
              <span class="min-w-0 flex-1 truncate">{{ m.id === detail.guild.ownerId ? '👑 ' : '' }}{{ m.name }}</span>
              <button v-if="detail.isOwner && m.id !== myUserId" class="text-xs font-semibold text-nes-red hover:underline" :disabled="busy" @click="kick(m.id)">{{ t('social.guild.kick') }}</button>
            </li>
          </ul>
          <div class="flex flex-wrap gap-1.5">
            <button v-if="detail.isOwner" class="px-btn px-2 py-1 text-sm" @click="startEdit">{{ t('social.guild.edit') }}</button>
            <button class="px-btn px-2 py-1 text-sm" :disabled="busy" @click="leave">{{ t('social.guild.leave') }}</button>
            <button v-if="detail.isOwner" class="px-btn px-btn-red px-2 py-1 text-sm" :disabled="busy" @click="disband">{{ t('social.guild.disband') }}</button>
          </div>
        </div>

        <div class="flex min-h-0 flex-col gap-3">
          <p class="font-pixel text-[9px] uppercase text-paper/80">{{ t('social.guild.boardTitle') }}</p>
          <div class="min-h-40 flex-1 overflow-y-auto rounded border-[3px] border-ink bg-[#c89a5a] bg-[radial-gradient(#a87c42_1px,transparent_1px)] bg-[length:6px_6px] p-3">
            <p v-if="!detail.notices.length" class="mt-8 text-center font-semibold text-ink/70">{{ t('social.guild.boardEmpty') }}</p>
            <div class="grid gap-3 sm:grid-cols-2">
              <div
                v-for="(n, i) in detail.notices"
                :key="n.id"
                class="relative border-2 border-ink/40 p-2.5 pt-3.5 text-ink shadow-[3px_3px_0_rgba(28,24,48,0.35)]"
                :class="i % 2 ? 'rotate-1' : '-rotate-1'"
                :style="{ backgroundColor: n.color }"
              >
                <span class="absolute left-1/2 top-1 h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-ink" :style="{ backgroundColor: detail.guild.color }" />
                <p class="whitespace-pre-wrap break-words text-sm leading-snug">{{ n.text }}</p>
                <div class="mt-1.5 flex items-center justify-between text-xs text-ink/60">
                  <span>— {{ n.name }} · {{ when(n.at) }}</span>
                  <button v-if="n.userId === myUserId || detail.isOwner" class="font-semibold text-nes-red hover:underline" @click="removeNote(n.id)">{{ t('social.board.remove') }}</button>
                </div>
              </div>
            </div>
          </div>
          <form class="flex flex-col gap-2 sm:flex-row sm:items-end" @submit.prevent="post">
            <textarea v-model="note.text" maxlength="500" rows="2" class="px-input flex-1 resize-none" :placeholder="t('social.guild.notePlaceholder')" />
            <div class="flex items-center gap-1.5">
              <button
                v-for="c in NOTE_COLORS"
                :key="c"
                type="button"
                class="h-6 w-6 border-[3px] border-ink"
                :class="note.color === c && 'outline-2 outline-offset-1 outline-paper'"
                :style="{ backgroundColor: c }"
                @click="note.color = c"
              />
              <button :disabled="busy || !note.text.trim()" class="px-btn px-btn-green px-3 py-2 text-sm font-semibold">{{ t('social.board.pin') }}</button>
            </div>
          </form>
        </div>
      </div>

      <!-- all guilds -->
      <div v-else-if="view === 'list'" class="min-h-0 flex-1 space-y-2 overflow-y-auto">
        <div v-for="i in invites" :key="`inv-${i.guildId}`" class="px-paper flex flex-wrap items-center gap-3 border-nes-yellow px-3 py-2">
          <span class="text-xl">✉️</span>
          <p class="min-w-0 flex-1 text-sm">{{ t('social.guild.invitedYou', { who: i.invitedBy, guild: `[${i.tag}] ${i.name}` }) }}</p>
          <button class="px-btn px-btn-green px-2 py-1 text-sm font-semibold" :disabled="busy" @click="join(i.guildId)">{{ t('social.guild.accept') }}</button>
          <button class="px-btn px-2 py-1 text-sm" :disabled="busy" @click="declineInvite(i.guildId)">{{ t('social.guild.decline') }}</button>
        </div>
        <p v-if="!list.length" class="py-8 text-center text-paper/70">{{ t('social.guild.none') }}</p>
        <div v-for="g in list" :key="g.id" class="px-paper flex items-center gap-3 px-3 py-2">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center border-[3px] border-ink font-pixel text-[8px] text-white" :style="{ backgroundColor: g.color }">{{ g.tag }}</div>
          <div class="min-w-0 flex-1 leading-tight">
            <p class="truncate font-bold">{{ g.name }}</p>
            <p class="text-xs text-ink/60">{{ GUILD_POLICIES[g.policy].icon }} {{ t(`social.policy.${g.policy}.label`) }} · {{ plural(g.members, 'social.guild.members') }}<template v-if="g.ownerName"> · {{ t('social.guild.leader', { name: g.ownerName }) }}</template></p>
          </div>
          <span v-if="g.id === myGuildId" class="font-pixel text-[8px] text-nes-green">{{ t('social.guild.yours') }}</span>
          <button v-else-if="g.policy === 'open' || invitedTo(g.id)" class="px-btn px-btn-blue px-2 py-1 text-sm font-semibold" :disabled="busy" @click="join(g.id)">
            {{ invitedTo(g.id) ? t('social.guild.acceptInvite') : t('social.guild.join') }}
          </button>
          <span v-else class="text-xs font-semibold text-ink/50">{{ g.policy === 'closed' ? t('social.policy.closed.label') : t('social.policy.invite.label') }}</span>
        </div>
      </div>

      <!-- create / edit -->
      <form v-else class="space-y-3" @submit.prevent="view === 'edit' ? save() : create()">

        <div class="grid gap-3 sm:grid-cols-[1fr_8rem]">
          <label class="space-y-1">
            <span class="font-pixel text-[8px] uppercase text-paper/80">{{ t('social.guild.name') }}</span>
            <input v-model="form.name" maxlength="40" required class="px-input" :placeholder="t('social.guild.namePlaceholder')">
          </label>
          <label class="space-y-1">
            <span class="font-pixel text-[8px] uppercase text-paper/80">{{ t('social.guild.tag') }}</span>
            <input v-model="form.tag" maxlength="5" required class="px-input uppercase" :placeholder="t('social.guild.tagPlaceholder')">
          </label>
        </div>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('social.guild.color') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="c in AVATAR_COLORS"
              :key="c"
              type="button"
              class="h-6 w-6 border-[3px] border-ink"
              :class="form.color === c && 'scale-110 outline-2 outline-offset-1 outline-paper'"
              :style="{ backgroundColor: c }"
              @click="form.color = c"
            />
          </div>
        </div>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('social.guild.whoCanJoin') }}</p>
          <div class="grid gap-1.5 sm:grid-cols-3">
            <button
              v-for="key in POLICY_KEYS"
              :key="key"
              type="button"
              class="px-btn flex-col items-start gap-0 px-2 py-1.5 text-left text-sm"
              :class="form.policy === key && 'px-btn-blue'"
              @click="form.policy = key"
            >
              <span class="font-semibold">{{ GUILD_POLICIES[key].icon }} {{ t(`social.policy.${key}.label`) }}</span>
              <span class="text-xs opacity-80">{{ t(`social.policy.${key}.hint`) }}</span>
            </button>
          </div>
        </div>
        <button :disabled="busy" class="px-btn px-btn-green w-full py-3 font-pixel text-xs">{{ view === 'edit' ? t('social.guild.save') : t('social.guild.createBtn') }}</button>
      </form>
    </div>
  </div>
</template>
