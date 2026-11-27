<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
const { user, fetch: refreshSession } = useUserSession()
const { t } = useT()

const name = ref(user.value?.name ?? '')
const look = ref(lookOfUser(user.value))
const saving = ref(false)
const tab = ref<'perfil' | 'teclas' | 'avisos' | 'midia' | 'app'>('perfil')
const error = ref('')

async function save() {
  saving.value = true
  error.value = ''
  try {
    await $fetch('/api/me', { method: 'PATCH', body: { name: name.value, ...look.value } })
    await refreshSession()
    emit('close')
  }
  catch (e: any) {
    error.value = e?.data?.message ?? tr('profile.saveError')
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('close')">
    <form class="px-window max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] w-full max-w-2xl space-y-5 overflow-y-auto p-4 sm:p-6" @submit.prevent="save">
      <div class="flex items-center justify-between">
        <h2 class="px-title text-sm">{{ t('profile.title') }}</h2>
        <button type="button" class="px-btn px-btn-red p-0.5" @click="emit('close')"><AppIcon name="x" /></button>
      </div>
      <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        <button type="button" class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'perfil' && 'px-btn-blue'" @click="tab = 'perfil'">{{ t('profile.tab.profile') }}</button>
        <button type="button" class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'teclas' && 'px-btn-blue'" @click="tab = 'teclas'">{{ t('profile.tab.keys') }}</button>
        <button type="button" class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'avisos' && 'px-btn-blue'" @click="tab = 'avisos'">{{ t('profile.tab.notifications') }}</button>
        <button type="button" class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'midia' && 'px-btn-blue'" @click="tab = 'midia'">{{ t('profile.tab.media') }}</button>
        <button type="button" class="px-btn py-1.5 text-sm font-semibold" :class="tab === 'app' && 'px-btn-blue'" @click="tab = 'app'">{{ t('profile.tab.app') }}</button>
      </div>

      <KeybindsEditor v-if="tab === 'teclas'" />
      <NotificationSettings v-else-if="tab === 'avisos'" />
      <MediaSettings v-else-if="tab === 'midia'" />
      <InstallApp v-else-if="tab === 'app'" />
      <template v-else>

      <LanguageSwitcher />

      <label class="block space-y-1">
        <span class="font-pixel text-[9px] uppercase text-paper/80">{{ t('profile.name') }}</span>
        <input v-model="name" maxlength="60" required class="px-input">
      </label>

      <AvatarEditor v-model:look="look" />

      <p v-if="error" class="px-paper px-3 py-2 text-sm !text-nes-red">{{ error }}</p>

      <button :disabled="saving" class="px-btn px-btn-green w-full py-3 font-pixel text-xs">
        {{ saving ? t('profile.saving') : t('profile.save') }}
      </button>
      </template>
    </form>
  </div>
</template>
