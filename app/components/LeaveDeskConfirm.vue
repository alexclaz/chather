<script setup lang="ts">
/** Confirmation to leave a locked desk (Enter confirms, Esc cancels). */
defineProps<{ name: string }>()
const emit = defineEmits<{ confirm: [], cancel: [] }>()
const { t } = useT()
const confirmBtn = ref<HTMLButtonElement>()
const cancelBtn = ref<HTMLButtonElement>()

// Capture before the chat (which uses Enter to focus the text field)
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== 'Escape') return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (e.key === 'Enter' && document.activeElement !== cancelBtn.value) emit('confirm')
  else emit('cancel')
}
onMounted(() => {
  confirmBtn.value?.focus()
  window.addEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 sm:p-4" @click.self="emit('cancel')">
    <div class="px-window w-full max-w-sm space-y-4 p-5 text-center sm:p-6">
      <p class="px-title text-xs leading-relaxed">{{ t('desk.leave.title') }}</p>
      <p class="text-paper/80">{{ t('desk.leave.body', { name }) }}</p>
      <div class="grid grid-cols-2 gap-2">
        <button ref="cancelBtn" class="px-btn py-2 font-semibold" @click="emit('cancel')">{{ t('desk.leave.stay') }}</button>
        <button ref="confirmBtn" class="px-btn px-btn-red py-2 font-semibold" @click="emit('confirm')">{{ t('desk.leave.leave') }}</button>
      </div>
    </div>
  </div>
</template>
