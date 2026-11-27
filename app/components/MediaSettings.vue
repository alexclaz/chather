<script setup lang="ts">
/** "UI, voice and video" settings tab: font, microphone, headphones/speaker, volume and camera. */
const { state, setDevice, setOutputVolume } = useOffice()
const { font, setFont } = useUiFont()
const { t } = useT()

const mics = ref<MediaDeviceInfo[]>([])
const speakers = ref<MediaDeviceInfo[]>([])
const cams = ref<MediaDeviceInfo[]>([])
/** Older Firefox/Safari don't let you pick the output: it stays on the system default. */
const canPickSpeaker = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype

async function loadDevices() {
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.deviceId && d.deviceId !== 'default')
    mics.value = devices.filter(d => d.kind === 'audioinput')
    speakers.value = devices.filter(d => d.kind === 'audiooutput')
    cams.value = devices.filter(d => d.kind === 'videoinput')
  }
  catch { /* no permission */ }
}

onMounted(() => {
  loadDevices()
  navigator.mediaDevices?.addEventListener('devicechange', loadDevices)
})

const micOn = computed(() => state.micMode !== 'off')
const hearingMe = useSpeaking(computed(() => state.localMic), micOn)
const volumePct = computed(() => Math.round(state.outputVolume * 100))

// ---------------------------------------------------------------- camera test

const preview = ref<HTMLVideoElement>()
const testing = ref(false)
const camError = ref('')
let testStream: MediaStream | null = null

function stopTest() {
  testStream?.getTracks().forEach(t => t.stop())
  testStream = null
  testing.value = false
}

async function startTest() {
  stopTest()
  camError.value = ''
  // Camera already on in the office: shows that same one, without opening another
  if (state.localCam) {
    testing.value = true
    await nextTick()
    if (preview.value) preview.value.srcObject = state.localCam
    return
  }
  try {
    testStream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: state.devices.cam ? { ideal: state.devices.cam } : undefined, width: { ideal: 320 } },
    })
    testing.value = true
    await nextTick()
    if (preview.value) preview.value.srcObject = testStream
    loadDevices()
  }
  catch {
    camError.value = tr('settings.ui.camError')
  }
}

async function pickCam(id: string) {
  await setDevice('cam', id)
  if (testing.value) startTest()
}

onBeforeUnmount(() => {
  stopTest()
  navigator.mediaDevices?.removeEventListener('devicechange', loadDevices)
})

const caption = 'flex items-center gap-1.5 font-pixel text-[9px] uppercase text-paper/80'
const select = 'px-input !py-1.5 text-sm'
</script>

<template>
  <div class="space-y-5">
    <section class="space-y-3">
      <h3 class="font-pixel text-[10px] uppercase text-nes-yellow">{{ t('settings.ui.interface') }}</h3>
      <div class="space-y-1">
        <span :class="caption">{{ t('settings.ui.font') }}</span>
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <button
            v-for="f in UI_FONTS"
            :key="f.id"
            type="button"
            class="px-btn px-2 py-1.5 text-sm"
            :class="font === f.id && 'px-btn-blue'"
            :style="{ fontFamily: f.family }"
            @click="setFont(f.id)"
          >
            {{ t(f.labelKey) }}
          </button>
        </div>
        <span class="block text-xs text-paper/60">{{ t('settings.ui.fontHint') }}</span>
      </div>
    </section>

    <section class="space-y-3">
      <h3 class="font-pixel text-[10px] uppercase text-nes-yellow">{{ t('settings.ui.voice') }}</h3>
      <label class="block space-y-1">
        <span :class="caption">
          <AppIcon name="mic" />
          {{ t('settings.ui.mic') }}
          <span v-if="micOn" class="ml-auto flex items-center gap-1.5 normal-case">
            <span class="font-sans text-xs text-paper/60">{{ hearingMe ? t('settings.ui.micHearing') : t('settings.ui.micSpeak') }}</span>
            <span class="h-3 w-3 border-2 border-ink transition-colors" :class="hearingMe ? 'bg-nes-green' : 'bg-paper-dark'" />
          </span>
          <span v-else class="ml-auto font-sans text-xs normal-case text-paper/60">{{ t('settings.ui.micDisconnected') }}</span>
        </span>
        <select :value="state.devices.mic" :class="select" @change="setDevice('mic', ($event.target as HTMLSelectElement).value)">
          <option value="">{{ t('settings.ui.default') }}</option>
          <option v-for="d in mics" :key="d.deviceId" :value="d.deviceId">{{ d.label || t('settings.ui.micFallback') }}</option>
        </select>
      </label>

      <label class="block space-y-1">
        <span :class="caption">
          <AppIcon name="headphones" />
          {{ t('settings.ui.speaker') }}
        </span>
        <select
          v-if="canPickSpeaker"
          :value="state.devices.speaker"
          :class="select"
          @change="setDevice('speaker', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">{{ t('settings.ui.default') }}</option>
          <option v-for="d in speakers" :key="d.deviceId" :value="d.deviceId">{{ d.label || t('settings.ui.speakerFallback') }}</option>
        </select>
        <span v-else class="block text-xs text-paper/60">{{ t('settings.ui.speakerUnsupported') }}</span>
      </label>

      <label class="block space-y-1">
        <span :class="caption">
          <AppIcon :name="state.outputVolume ? 'volume' : 'volume-x'" />
          {{ t('settings.ui.volume') }}
          <span class="ml-auto">{{ volumePct }}%</span>
        </span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          :value="volumePct"
          class="w-full accent-nes-blue"
          @input="setOutputVolume(Number(($event.target as HTMLInputElement).value) / 100)"
        >
      </label>
    </section>

    <section class="space-y-3">
      <h3 class="font-pixel text-[10px] uppercase text-nes-yellow">{{ t('settings.ui.video') }}</h3>
      <label class="block space-y-1">
        <span :class="caption">
          <AppIcon name="video" />
          {{ t('settings.ui.camera') }}
        </span>
        <select :value="state.devices.cam" :class="select" @change="pickCam(($event.target as HTMLSelectElement).value)">
          <option value="">{{ t('settings.ui.default') }}</option>
          <option v-for="d in cams" :key="d.deviceId" :value="d.deviceId">{{ d.label || t('settings.ui.cameraFallback') }}</option>
        </select>
      </label>
      <div class="flex flex-wrap items-start gap-3">
        <div class="px-paper flex aspect-video w-48 shrink-0 items-center justify-center overflow-hidden !p-0">
          <video v-if="testing" ref="preview" autoplay muted playsinline class="h-full w-full -scale-x-100 object-cover" />
          <AppIcon v-else name="video-off" class="text-ink/40" />
        </div>
        <div class="space-y-2">
          <button type="button" class="px-btn px-3 py-1.5 text-sm font-semibold" :class="testing && 'px-btn-red'" @click="testing ? stopTest() : startTest()">
            {{ testing ? t('settings.ui.testStop') : t('settings.ui.testStart') }}
          </button>
          <p class="text-xs text-paper/60">{{ t('settings.ui.testHint') }}</p>
          <p v-if="camError" class="text-xs text-nes-red">{{ camError }}</p>
        </div>
      </div>
      <div class="space-y-1">
        <button type="button" class="px-btn px-3 py-1.5 text-sm font-semibold" :class="state.diagOpen && 'px-btn-blue'" @click="state.diagOpen = !state.diagOpen">
          {{ state.diagOpen ? t('settings.ui.perfHide') : t('settings.ui.perfShow') }}
        </button>
        <p class="text-xs text-paper/60">{{ t('settings.ui.perfHint') }}</p>
      </div>
    </section>
  </div>
</template>
