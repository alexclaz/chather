<script setup lang="ts">
import type { MessageKey } from '#shared/i18n'

/** "Notifications" settings tab: chooses which alerts show up on screen. */
const { state, setNotif, setCallSound } = useOffice()
const { t } = useT()

const KINDS: Array<{ id: NotifKind, icon: string, labelKey: MessageKey, hintKey: MessageKey }> = [
  { id: 'call', icon: '📣', labelKey: 'settings.notif.call', hintKey: 'settings.notif.call.hint' },
  { id: 'note', icon: '📝', labelKey: 'settings.notif.note', hintKey: 'settings.notif.note.hint' },
  { id: 'board', icon: '📌', labelKey: 'settings.notif.board', hintKey: 'settings.notif.board.hint' },
  { id: 'guildBoard', icon: '🛡', labelKey: 'settings.notif.guildBoard', hintKey: 'settings.notif.guildBoard.hint' },
  { id: 'guildJoin', icon: '➕', labelKey: 'settings.notif.guildJoin', hintKey: 'settings.notif.guildJoin.hint' },
  { id: 'guildLeave', icon: '➖', labelKey: 'settings.notif.guildLeave', hintKey: 'settings.notif.guildLeave.hint' },
]
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm text-paper/70">{{ t('settings.notif.intro') }}</p>
    <div class="grid gap-1.5 sm:grid-cols-2">
      <label v-for="k in KINDS" :key="k.id" class="px-paper flex cursor-pointer items-center gap-2 px-2 py-1.5">
        <input type="checkbox" class="h-4 w-4 shrink-0" :checked="!state.notifOff.includes(k.id)" @change="setNotif(k.id, ($event.target as HTMLInputElement).checked)">
        <span class="text-lg leading-none">{{ k.icon }}</span>
        <span class="leading-tight">
          <span class="block font-bold">{{ t(k.labelKey) }}</span>
          <span class="block text-xs text-ink/60">{{ t(k.hintKey) }}</span>
        </span>
      </label>
    </div>
    <label class="px-paper flex cursor-pointer items-center gap-2 px-2 py-1.5">
      <input type="checkbox" class="h-4 w-4 shrink-0" :checked="state.callSound" @change="setCallSound(($event.target as HTMLInputElement).checked)">
      <span class="text-lg leading-none">🔔</span>
      <span class="leading-tight">
        <span class="block font-bold">{{ t('settings.notif.callSound') }}</span>
        <span class="block text-xs text-ink/60">{{ t('settings.notif.callSound.hint') }}</span>
      </span>
    </label>
  </div>
</template>
