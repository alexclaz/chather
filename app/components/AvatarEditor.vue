<script setup lang="ts">
import type { MessageKey } from '#shared/i18n'

const { t } = useT()
const look = defineModel<Required<AvatarLook>>('look', { required: true })

const DIRS: Dir[] = ['down', 'left', 'up', 'right']
const dirIndex = ref(0)
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (dirIndex.value = (dirIndex.value + 1) % 4), 1600)
})
onBeforeUnmount(() => timer && clearInterval(timer))

const tab = ref<'corpo' | 'roupa' | 'fantasia' | 'pet'>('corpo')
const regular = OUTFITS.map((o, i) => ({ ...o, i })).filter(o => !o.costume)
const costumes = OUTFITS.map((o, i) => ({ ...o, i })).filter(o => o.costume)

function set<K extends keyof AvatarLook>(key: K, value: Required<AvatarLook>[K]) {
  look.value = { ...look.value, [key]: value }
}

/** Same look, swapping just one field (for the thumbnails). */
function preview<K extends keyof AvatarLook>(key: K, value: Required<AvatarLook>[K]): AvatarLook {
  return { ...look.value, [key]: value }
}

const petStyles = computed(() => PETS[look.value.pet]?.styles ?? [])

function pickPet(pet: number) {
  look.value = { ...look.value, pet, petStyle: 0 }
}

function randomize() {
  const pick = (n: number) => Math.floor(Math.random() * n)
  const costume = Math.random() < 0.25
  look.value = {
    color: OUTFIT_COLORS[pick(OUTFIT_COLORS.length)]!,
    hair: pick(HAIR_COLORS.length),
    skin: look.value.skin,
    hairStyle: pick(HAIR_STYLES.length),
    outfit: costume ? costumes[pick(costumes.length)]!.i : regular[pick(regular.length)]!.i,
    accessory: Math.random() < 0.4 ? pick(ACCESSORIES.length) : 0,
    pet: look.value.pet,
    petStyle: look.value.petStyle,
  }
}

/** Hair/outfit/accessory names are indexed by position (the index is what gets saved in the database). */
function nameOf(kind: 'hairStyle' | 'hairColor' | 'outfit' | 'accessory', i: number) {
  return t(`profile.${kind}.${i}` as MessageKey)
}
const petName = (id: string) => t(`profile.pet.${id}` as MessageKey)
const petStyleName = (style: string) => t(`profile.petStyle.${PETS[look.value.pet]?.id}.${style}` as MessageKey)
function tabLabel(id: 'corpo' | 'roupa' | 'fantasia' | 'pet') {
  return t(({ corpo: 'profile.avatar.tab.hair', roupa: 'profile.avatar.tab.outfit', fantasia: 'profile.avatar.tab.costume', pet: 'profile.avatar.tab.pet' } as const)[id])
}

const chip = 'flex flex-col items-center gap-0.5 rounded border-[3px] p-1 transition'
const swatch = 'h-6 w-6 border-[3px] border-ink transition'
</script>

<template>
  <div class="flex flex-col gap-4 sm:flex-row">
    <div class="flex shrink-0 flex-col items-center gap-2">
      <div class="px-paper flex h-40 w-28 items-center justify-center bg-[repeating-conic-gradient(#e8e4d8_0_25%,#f8f6ee_0_50%)] bg-[length:16px_16px]">
        <PixelAvatar :look="look" :dir="DIRS[dirIndex]" walk :scale="5" />
      </div>
      <PetAvatar v-if="look.pet" :pet="look.pet" :pet-style="look.petStyle" :scale="4" />
      <button type="button" class="px-btn w-28 py-1.5 text-sm font-semibold" @click="randomize">
        {{ t('profile.avatar.random') }}
      </button>
    </div>

    <div class="min-w-0 flex-1 space-y-3">
      <div class="grid grid-cols-4 gap-1.5">
        <button
          v-for="tb in (['corpo', 'roupa', 'fantasia', 'pet'] as const)"
          :key="tb"
          type="button"
          class="px-btn py-1 font-pixel text-[8px] uppercase"
          :class="tab === tb && 'px-btn-blue'"
          @click="tab = tb"
        >
          {{ tabLabel(tb) }}
        </button>
      </div>

      <template v-if="tab === 'corpo'">
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.hairStyle') }}</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="(h, i) in HAIR_STYLES"
              :key="h.name"
              type="button"
              :title="nameOf('hairStyle', i)"
              :class="[chip, look.hairStyle === i ? 'border-nes-yellow bg-paper/20' : 'border-transparent hover:bg-paper/10']"
              @click="set('hairStyle', i)"
            >
              <PixelAvatar :look="preview('hairStyle', i)" :scale="2" />
            </button>
          </div>
        </div>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.hairColor') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(h, i) in HAIR_COLORS"
              :key="h.base"
              type="button"
              :title="nameOf('hairColor', i)"
              :class="[swatch, look.hair === i ? 'scale-110 outline-2 outline-offset-1 outline-paper' : 'hover:scale-105']"
              :style="{ backgroundColor: h.base }"
              @click="set('hair', i)"
            />
          </div>
        </div>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.skin') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(s, i) in SKIN_TONES"
              :key="s.base"
              type="button"
              :class="[swatch, look.skin === i ? 'scale-110 outline-2 outline-offset-1 outline-paper' : 'hover:scale-105']"
              :style="{ backgroundColor: s.base }"
              @click="set('skin', i)"
            />
          </div>
        </div>
      </template>

      <template v-else-if="tab === 'pet'">
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.pet') }}</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="(p, i) in PETS"
              :key="p.id"
              type="button"
              :title="petName(p.id)"
              :class="[chip, 'w-16', look.pet === i ? 'border-nes-yellow bg-paper/20' : 'border-transparent hover:bg-paper/10']"
              @click="pickPet(i)"
            >
              <PetAvatar v-if="i" :pet="i" :pet-style="look.pet === i ? look.petStyle : 0" :scale="3" />
              <span v-else class="flex h-[39px] items-center text-xl">🚫</span>
              <span class="max-w-14 truncate text-[10px] leading-none">{{ petName(p.id) }}</span>
            </button>
          </div>
          <p class="mt-2 text-xs text-paper/60">{{ t('profile.avatar.petHint') }}</p>
        </div>
        <div v-if="petStyles.length">
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ look.pet === 1 ? t('profile.avatar.breed') : t('profile.avatar.petColor') }}</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="(name, i) in petStyles"
              :key="name"
              type="button"
              :title="petStyleName(name)"
              :class="[chip, 'w-16', look.petStyle === i ? 'border-nes-yellow bg-paper/20' : 'border-transparent hover:bg-paper/10']"
              @click="set('petStyle', i)"
            >
              <PetAvatar :pet="look.pet" :pet-style="i" :scale="3" />
              <span class="max-w-14 truncate text-[10px] leading-none">{{ petStyleName(name) }}</span>
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ tab === 'roupa' ? t('profile.avatar.outfit') : t('profile.avatar.costume') }}</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="o in (tab === 'roupa' ? regular : costumes)"
              :key="o.name"
              type="button"
              :title="nameOf('outfit', o.i)"
              :class="[chip, look.outfit === o.i ? 'border-nes-yellow bg-paper/20' : 'border-transparent hover:bg-paper/10']"
              @click="set('outfit', o.i)"
            >
              <PixelAvatar :look="preview('outfit', o.i)" :scale="2" />
              <span class="max-w-14 truncate text-[10px] leading-none">{{ nameOf('outfit', o.i) }}</span>
            </button>
          </div>
        </div>
        <div>
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.color') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="c in OUTFIT_COLORS"
              :key="c"
              type="button"
              :class="[swatch, look.color === c ? 'scale-110 outline-2 outline-offset-1 outline-paper' : 'hover:scale-105']"
              :style="{ backgroundColor: c }"
              @click="set('color', c)"
            />
          </div>
        </div>
        <div v-if="tab === 'roupa'">
          <p class="mb-1 font-pixel text-[8px] uppercase text-paper/80">{{ t('profile.avatar.accessory') }}</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="(a, i) in ACCESSORIES"
              :key="a.name"
              type="button"
              :title="nameOf('accessory', i)"
              :class="[chip, look.accessory === i ? 'border-nes-yellow bg-paper/20' : 'border-transparent hover:bg-paper/10']"
              @click="set('accessory', i)"
            >
              <PixelAvatar :look="preview('accessory', i)" :scale="2" />
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
