<script setup lang="ts">
definePageMeta({ middleware: 'admin' })
const { t, locale } = useT()
useHead({ title: computed(() => t('admin.title')) })

interface AdminUser {
  id: number
  name: string
  email: string
  role: Role
  blocked: boolean
  online: boolean
  lastSeenAt: number | null
}

const api = <T = unknown>(url: string, opts?: Record<string, unknown>) => $fetch<T>(url, opts as any)

const me = ref<{ id: number, role: Role } | null>(null)
const users = ref<AdminUser[]>([])
const search = ref('')
const error = ref('')
const flash = ref('')
const secret = ref<{ email: string, password: string } | null>(null)
const newUser = reactive({ name: '', email: '', role: 'member' as Role, password: '' })

const isSuper = computed(() => me.value?.role === 'superadmin')
const assignableRoles = computed<Role[]>(() => (isSuper.value ? ['member', 'admin', 'superadmin'] : ['member', 'admin']))
const visibleUsers = computed(() => {
  const q = search.value.trim().toLowerCase()
  return users.value.filter(u =>
    !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
  )
})

async function load() {
  try {
    const ov = await api<{ me: typeof me.value }>('/api/admin/overview')
    me.value = ov.me
    users.value = await api<AdminUser[]>('/api/admin/users')
  }
  catch (e: any) {
    error.value = e?.data?.message ?? t('admin.error.noAccess')
  }
}
onMounted(load)

async function run(fn: () => Promise<unknown>, ok?: string) {
  error.value = ''
  flash.value = ''
  try {
    await fn()
    if (ok) flash.value = ok
    await load()
  }
  catch (e: any) {
    error.value = e?.data?.message ?? t('admin.error.generic')
  }
}

const patchUser = (u: AdminUser, body: Record<string, unknown>, ok: string) => run(() => api(`/api/admin/users/${u.id}`, { method: 'PATCH', body }), ok)
const removeUser = (u: AdminUser) => {
  if (confirm(t('admin.confirm.remove', { name: u.name, email: u.email }))) {
    run(() => api(`/api/admin/users/${u.id}`, { method: 'DELETE' }), t('admin.flash.removed'))
  }
}
const resetPassword = (u: AdminUser) => run(async () => {
  const res = await api<{ tempPassword: string }>(`/api/admin/users/${u.id}/reset-password`, { method: 'POST' })
  secret.value = { email: u.email, password: res.tempPassword }
})
const createUser = () => run(async () => {
  const body = { ...newUser, password: newUser.password || undefined }
  const res = await api<{ tempPassword?: string }>('/api/admin/users', { method: 'POST', body })
  if (res.tempPassword) secret.value = { email: newUser.email, password: res.tempPassword }
  Object.assign(newUser, { name: '', email: '', role: 'member', password: '' })
}, t('admin.flash.created'))

function lastSeen(u: AdminUser) {
  if (u.online) return t('admin.online')
  if (!u.lastSeenAt) return t('admin.never')
  return t('admin.seen', { when: new Date(u.lastSeenAt).toLocaleString(locale.value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) })
}

function copySecret() {
  if (secret.value) navigator.clipboard?.writeText(secret.value.password).catch(() => {})
}
</script>

<template>
  <div class="min-h-full bg-[radial-gradient(ellipse_at_top,#2a3490,#0e0b1e_70%)] p-4 sm:p-8">
    <div class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="px-title text-base">{{ t('admin.heading') }}</h1>
          <p class="text-sm text-paper/70">{{ isSuper ? t('admin.role.superadmin') : t('admin.role.admin') }}</p>
        </div>
        <div class="flex gap-2">
          <NuxtLink to="/" class="px-btn px-btn-green px-3 py-2 text-sm font-semibold">{{ t('admin.back') }}</NuxtLink>
        </div>
      </header>

      <p v-if="error" class="px-paper px-3 py-2 font-semibold !text-nes-red">{{ error }}</p>
      <p v-if="flash" class="px-paper px-3 py-2 font-semibold !text-nes-green">{{ flash }}</p>
      <div v-if="secret" class="px-paper flex flex-wrap items-center gap-3 px-3 py-2">
        <span>{{ t('admin.secret.title', { email: secret.email }) }}</span>
        <code class="border-2 border-ink bg-white px-2 py-0.5 font-pixel text-[11px]">{{ secret.password }}</code>
        <button class="px-btn px-2 py-0.5 text-sm" @click="copySecret">{{ t('admin.secret.copy') }}</button>
        <span class="text-xs text-ink/60">{{ t('admin.secret.note') }}</span>
        <button class="ml-auto px-btn p-0.5" @click="secret = null"><AppIcon name="x" /></button>
      </div>

      <!-- USERS -->
      <section class="space-y-4">
        <div class="flex flex-wrap gap-2">
          <input v-model="search" class="px-input max-w-xs !py-1.5" :placeholder="t('admin.search')">
        </div>

        <div class="px-window overflow-x-auto p-2">
          <table class="w-full min-w-[820px] text-left text-sm">
            <thead class="font-pixel text-[8px] uppercase text-paper/70">
              <tr>
                <th class="p-2">{{ t('admin.col.person') }}</th>
                <th class="p-2">{{ t('admin.col.role') }}</th>
                <th class="p-2">{{ t('admin.col.status') }}</th>
                <th class="p-2 text-right">{{ t('admin.col.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="u in visibleUsers" :key="u.id" class="border-t-2 border-paper/10" :class="u.blocked && 'opacity-60'">
                <td class="p-2">
                  <p class="font-bold">{{ u.name }} <span v-if="u.id === me?.id" class="font-normal text-paper/60">{{ t('admin.you') }}</span></p>
                  <p class="text-xs text-paper/70">{{ u.email }}</p>
                </td>
                <td class="p-2">
                  <select
                    :value="u.role"
                    class="px-input !py-1 text-xs"
                    :disabled="u.id === me?.id || (u.role === 'superadmin' && !isSuper)"
                    @change="patchUser(u, { role: ($event.target as HTMLSelectElement).value }, t('admin.flash.roleUpdated'))"
                  >
                    <option v-for="r in (u.role === 'superadmin' && !isSuper ? ['superadmin'] : assignableRoles)" :key="r" :value="r">{{ t(`admin.role.${r as Role}`) }}</option>
                  </select>
                </td>
                <td class="p-2">
                  <span class="inline-flex items-center gap-1.5">
                    <span class="h-2.5 w-2.5 border-2 border-ink" :class="u.blocked ? 'bg-nes-red' : u.online ? 'bg-nes-green' : 'bg-paper-dark'" />
                    {{ u.blocked ? t('admin.blocked') : lastSeen(u) }}
                  </span>
                </td>
                <td class="p-2">
                  <div v-if="u.id !== me?.id" class="flex justify-end gap-1.5">
                    <button class="px-btn px-2 py-1 text-xs" @click="resetPassword(u)">{{ t('admin.action.resetPassword') }}</button>
                    <button class="px-btn px-2 py-1 text-xs" @click="patchUser(u, { blocked: !u.blocked }, u.blocked ? t('admin.flash.unblocked') : t('admin.flash.blocked'))">
                      {{ u.blocked ? t('admin.action.unblock') : t('admin.action.block') }}
                    </button>
                    <button class="px-btn px-btn-red px-2 py-1 text-xs" @click="removeUser(u)">{{ t('admin.action.remove') }}</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!visibleUsers.length">
                <td colspan="4" class="p-6 text-center text-paper/60">{{ t('admin.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <form class="px-window space-y-3 p-4" @submit.prevent="createUser">
          <h2 class="px-title text-xs">{{ t('admin.new.title') }}</h2>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input v-model="newUser.name" required minlength="2" class="px-input" :placeholder="t('admin.new.name')">
            <input v-model="newUser.email" type="email" required class="px-input" :placeholder="t('admin.new.email')">
            <select v-model="newUser.role" class="px-input">
              <option v-for="r in assignableRoles" :key="r" :value="r">{{ t(`admin.role.${r}`) }}</option>
            </select>
            <input v-model="newUser.password" type="password" minlength="8" class="px-input" :placeholder="t('admin.new.password')">
          </div>
          <button class="px-btn px-btn-green px-4 py-2 text-sm font-semibold">{{ t('admin.new.submit') }}</button>
        </form>
      </section>
    </div>
  </div>
</template>
