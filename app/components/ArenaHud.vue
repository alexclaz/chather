<script setup lang="ts">
const emit = defineEmits<{ guilds: [] }>()
const { state, attack, setBlock, setFfa } = useOffice()
const { label } = useKeybinds()
const { t } = useT()

const me = computed(() => state.players[state.selfId])
const inArena = computed(() => !!me.value && zoneAt(me.value.x, me.value.y)?.id === 'arena')
const fighting = computed(() => !!me.value && inRing(me.value.x, me.value.y))

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 100)
})
onBeforeUnmount(() => timer && clearInterval(timer))

function cooldownLeft(m: MoveId): number {
  const until = state.cooldowns[m] ?? 0
  return Math.max(0, (until - now.value) / MOVES[m].cd)
}

const ranking = computed(() =>
  Object.values(state.players)
    .filter(p => p.kos > 0)
    .sort((a, b) => b.kos - a.kos)
    .slice(0, 5),
)
const hpRatio = computed(() => Math.max(0, me.value?.hp ?? 0) / MAX_HP)
</script>

<template>
  <div v-if="inArena" class="px-paper pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-3 py-2 sm:gap-4">
    <template v-if="fighting">
      <div class="w-36">
        <div class="mb-1 flex justify-between font-pixel text-[8px]">
          <span>{{ t('arena.hud.life') }}</span><span>{{ Math.max(0, me!.hp) }}/{{ MAX_HP }}</span>
        </div>
        <div class="h-3 border-2 border-ink bg-[#4a2030]">
          <div
            class="h-full transition-[width]"
            :class="hpRatio > 0.5 ? 'bg-nes-green' : hpRatio > 0.25 ? 'bg-nes-yellow' : 'bg-nes-red'"
            :style="{ width: `${hpRatio * 100}%` }"
          />
        </div>
      </div>

      <div class="flex gap-1.5">
        <button
          v-for="m in MOVE_IDS"
          :key="m"
          class="px-btn relative h-11 w-14 flex-col gap-0 overflow-hidden px-1 text-xs font-semibold"
          :disabled="me!.hp <= 0"
          :title="t('arena.move.title', { name: t(MOVES[m].labelKey), dmg: MOVES[m].dmg })"
          @click="attack(m)"
        >
          <kbd class="font-pixel text-[8px]">{{ label(m) }}</kbd>
          {{ t(MOVES[m].labelKey) }}
          <span class="absolute inset-x-0 bottom-0 bg-ink/45" :style="{ height: `${cooldownLeft(m) * 100}%` }" />
        </button>
        <button
          class="px-btn h-11 w-14 flex-col gap-0 px-1 text-xs font-semibold"
          :class="state.blocking && 'px-btn-blue'"
          :title="t('arena.hud.blockTitle')"
          @pointerdown="setBlock(true)"
          @pointerup="setBlock(false)"
          @pointerleave="setBlock(false)"
        >
          <kbd class="font-pixel text-[8px]">{{ label('block') }}</kbd>
          {{ t('arena.hud.block') }}
        </button>
      </div>
    </template>
    <span v-else class="font-semibold">{{ t('arena.hud.enter') }}</span>

    <div class="flex flex-col gap-1.5">
      <button class="px-btn px-2 py-1 text-xs font-semibold" :title="t('arena.hud.guildsTitle')" @click="emit('guilds')">
        🛡 {{ me?.guild ? `[${me.guild.tag}]` : t('arena.hud.guild') }}
      </button>
      <button
        class="px-btn px-2 py-1 text-xs font-semibold"
        :class="me?.ffa && 'px-btn-red'"
        :title="t('arena.hud.ffaTitle')"
        @click="setFfa(!me?.ffa)"
      >
        ⚔️ {{ me?.ffa ? t('arena.hud.ffa') : t('arena.hud.guildMode') }}
      </button>
    </div>

    <div class="min-w-28 border-l-[3px] border-ink/20 pl-3">
      <p class="font-pixel text-[8px]">{{ t('arena.hud.scoreboard') }}</p>
      <p v-if="!ranking.length" class="text-xs text-ink/60">{{ t('arena.hud.nobody') }}</p>
      <ol class="text-xs">
        <li v-for="(p, i) in ranking" :key="p.id" class="flex justify-between gap-3">
          <span class="truncate">{{ i === 0 ? '👑' : `${i + 1}.` }} {{ p.name }}</span>
          <b>{{ p.kos }}</b>
        </li>
      </ol>
    </div>
  </div>
</template>
