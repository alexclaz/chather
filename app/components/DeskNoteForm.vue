<script setup lang="ts">
const props = defineProps<{ deskId: string }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useT()
const { state, sendDeskNote } = useOffice()
const owner = computed(() => state.desks[props.deskId])
const text = ref('')
const input = ref<HTMLTextAreaElement>()
onMounted(() => input.value?.focus())

function submit() {
  if (!text.value.trim()) return
  sendDeskNote(props.deskId, text.value)
  emit('close')
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('close')">
    <form class="w-full max-w-md -rotate-1 border-[3px] border-ink bg-[#fff4a0] p-5 text-ink shadow-[6px_6px_0_rgba(0,0,0,0.45)]" @submit.prevent="submit">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="font-pixel text-[10px]">{{ t('desk.form.title', { name: owner?.name?.toUpperCase() ?? '' }) }}</h2>
        <button type="button" class="px-btn px-btn-red p-0.5" @click="emit('close')"><AppIcon name="x" /></button>
      </div>
      <textarea
        ref="input"
        v-model="text"
        maxlength="500"
        rows="5"
        class="w-full resize-none border-0 bg-[repeating-linear-gradient(transparent,transparent_23px,#e0c860_24px)] text-lg leading-6 outline-none"
        :placeholder="t('desk.form.placeholder')"
        @keydown.enter.exact.prevent="submit"
      />
      <div class="mt-3 flex items-center justify-between">
        <span class="text-xs text-ink/60">{{ t('desk.form.hint') }}</span>
        <button :disabled="!text.trim()" class="px-btn px-btn-blue px-3 py-1.5 text-sm font-semibold">{{ t('desk.form.submit') }}</button>
      </div>
    </form>
  </div>
</template>
