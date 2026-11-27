<script setup lang="ts">
import { LOCALES, isLocale } from '#shared/i18n'

const { t, locale, setLocale } = useT()
function onChange(e: Event) {
  const v = (e.target as HTMLSelectElement).value
  if (isLocale(v)) setLocale(v)
}
</script>

<template>
  <label class="block space-y-1">
    <span class="font-pixel text-[9px] uppercase text-paper/80">{{ t('app.language') }}</span>
    <select :value="locale" class="px-input" @change="onChange">
      <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
    </select>
  </label>
</template>
