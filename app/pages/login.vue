<script setup lang="ts">
definePageMeta({ middleware: 'guest' })
const { t } = useT()
useHead({ title: computed(() => t('auth.title')) })

const { fetch: refreshSession } = useUserSession()
const mode = ref<'login' | 'register'>('login')
const form = reactive({ name: '', email: '', password: '' })
const loading = ref(false)
const error = ref('')
const bg = ref('')

const CREW: Array<{ look: AvatarLook, dir: Dir }> = [
  { look: { color: '#38a048', hair: 2, skin: 1, hairStyle: 0, outfit: 11 }, dir: 'right' },
  { look: { color: '#3a7ae8', hair: 1, skin: 3, hairStyle: 6, outfit: 4, accessory: 2 }, dir: 'down' },
  { look: { color: '#e83a5a', hair: 0, skin: 0, hairStyle: 1, outfit: 3, accessory: 6 }, dir: 'down' },
  { look: { color: '#2a3a8a', hair: 0, skin: 2, outfit: 12 }, dir: 'left' },
]

onMounted(() => {
  bg.value = renderOfficeMap().toDataURL()
})

async function submit() {
  loading.value = true
  error.value = ''
  try {
    const body = mode.value === 'login' ? { email: form.email, password: form.password } : form
    await $fetch(`/api/auth/${mode.value}`, { method: 'POST', body })
    await refreshSession()
    await navigateTo('/')
  }
  catch (e: any) {
    error.value = e?.data?.message ?? t('auth.error.generic')
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="relative flex min-h-full items-center justify-center overflow-hidden p-6">
    <div
      class="pixelated absolute inset-0 opacity-60"
      :style="bg ? { backgroundImage: `url(${bg})`, backgroundSize: '2304px 1536px', animation: 'px-scroll 160s linear infinite' } : {}"
    />
    <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(14,11,30,0.55),rgba(14,11,30,0.92)_75%)]" />

    <div class="relative w-full max-w-sm">
      <div class="mb-6 text-center">
        <div class="mb-4 flex items-end justify-center gap-2">
          <PixelAvatar v-for="(c, i) in CREW" :key="i" :look="c.look" :dir="c.dir" walk :scale="4" />
        </div>
        <h1 class="px-title text-lg leading-relaxed text-nes-yellow">CHATHER</h1>
        <p class="mt-2 text-paper/80">{{ t('auth.tagline') }}</p>
      </div>

      <form class="px-window space-y-4 p-5" @submit.prevent="submit">
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="m in (['login', 'register'] as const)"
            :key="m"
            type="button"
            class="px-btn py-2 font-pixel text-[9px]"
            :class="mode === m && 'px-btn-blue'"
            @click="mode = m; error = ''"
          >
            {{ m === 'login' ? t('auth.tab.login') : t('auth.tab.register') }}
          </button>
        </div>

        <label v-if="mode === 'register'" class="block space-y-1">
          <span class="font-pixel text-[9px] uppercase text-paper/80">{{ t('auth.field.name') }}</span>
          <input v-model="form.name" required minlength="2" maxlength="60" autocomplete="name" class="px-input">
        </label>
        <label class="block space-y-1">
          <span class="font-pixel text-[9px] uppercase text-paper/80">{{ t('auth.field.email') }}</span>
          <input v-model="form.email" type="email" required autocomplete="email" class="px-input">
        </label>
        <label class="block space-y-1">
          <span class="font-pixel text-[9px] uppercase text-paper/80">{{ t('auth.field.password') }}</span>
          <input
            v-model="form.password"
            type="password"
            required
            :minlength="mode === 'register' ? 8 : undefined"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
            class="px-input"
          >
        </label>

        <LanguageSwitcher />

        <p v-if="error" class="px-paper px-3 py-2 text-sm font-semibold !text-nes-red">{{ error }}</p>

        <button :disabled="loading" class="px-btn px-btn-red w-full py-3.5 font-pixel text-xs">
          <span :class="!loading && 'px-cursor'">{{ loading ? t('auth.submit.loading') : mode === 'login' ? t('auth.submit.login') : t('auth.submit.register') }}</span>
        </button>
      </form>
    </div>
  </div>
</template>
