<script setup lang="ts">
const emit = defineEmits<{ guilds: [] }>()
const { state, shoot, setFfa } = useOffice()
const { label } = useKeybinds()
const { t } = useT()

const me = computed(() => state.players[state.selfId])
const inPaintball = computed(() => !!me.value && zoneAt(me.value.x, me.value.y)?.id === 'paintball')
const playing = computed(() => !!me.value && inPaintballField(me.value.x, me.value.y))

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 100)
})
onBeforeUnmount(() => timer && clearInterval(timer))

const reload = computed(() => Math.max(0, (state.shotReadyAt - now.value) / SHOT_CD_MS))

const ranking = computed(() =>
  Object.values(state.players)
    .filter(p => p.pbHits > 0)
    .sort((a, b) => b.pbHits - a.pbHits)
    .slice(0, 5),
)
</script>

<template>
  <div v-if="inPaintball" class="px-paper pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-3 py-2 sm:gap-4">
    <span v-if="me?.splat" class="font-semibold">{{ t('arena.pb.splat') }}</span>
    <button
      v-else-if="playing"
      class="px-btn relative h-11 w-20 flex-col gap-0 overflow-hidden px-1 text-xs font-semibold"
      :title="t('arena.pb.shootTitle')"
      @click="shoot()"
    >
      <kbd class="font-pixel text-[8px]">{{ label('shoot') }}</kbd>
      {{ t('arena.pb.shoot') }}
      <span class="absolute inset-x-0 bottom-0 bg-ink/45" :style="{ height: `${reload * 100}%` }" />
    </button>
    <span v-else class="font-semibold">{{ t('arena.pb.enter') }}</span>

    <div class="flex flex-col gap-1.5">
      <button class="px-btn px-2 py-1 text-xs font-semibold" :title="t('arena.pb.guildsTitle')" @click="emit('guilds')">
        🛡 {{ me?.guild ? `[${me.guild.tag}]` : t('arena.hud.guild') }}
      </button>
      <button
        class="px-btn px-2 py-1 text-xs font-semibold"
        :class="me?.ffa && 'px-btn-red'"
        :title="t('arena.pb.ffaTitle')"
        @click="setFfa(!me?.ffa)"
      >
        ⚔️ {{ me?.ffa ? t('arena.hud.ffa') : t('arena.hud.guildMode') }}
      </button>
    </div>

    <div class="min-w-28 border-l-[3px] border-ink/20 pl-3">
      <p class="font-pixel text-[8px]">{{ t('arena.pb.scoreboard') }}</p>
      <p v-if="!ranking.length" class="text-xs text-ink/60">{{ t('arena.hud.nobody') }}</p>
      <ol class="text-xs">
        <li v-for="(p, i) in ranking" :key="p.id" class="flex justify-between gap-3">
          <span class="truncate">{{ i === 0 ? '👑' : `${i + 1}.` }} {{ p.name }}</span>
          <b>{{ p.pbHits }}</b>
        </li>
      </ol>
    </div>
  </div>
</template>
