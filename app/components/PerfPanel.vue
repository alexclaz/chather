<script setup lang="ts">
import { Track, type LocalVideoTrack, type RemoteVideoTrack, type Room } from 'livekit-client'

/**
 * Performance panel (Settings → Video): the canvas (fps, draw time, main-thread stalls)
 * and each video (resolution, fps, bandwidth, CPU/network bottleneck, decoder). Updates once per second.
 */
const { state } = useOffice()
const { t } = useT()

interface Row { label: string, detail: string, warn?: boolean }
const general = ref<Row[]>([])
const videos = ref<Row[]>([])

/** Counters from the previous reading, to compute per-second rates (bandwidth, fps, dropped frames). */
const prev = new Map<string, { bytes: number, frames: number, dropped: number, at: number }>()
function delta(key: string, bytes = 0, frames = 0, dropped = 0) {
  const now = performance.now()
  const p = prev.get(key)
  prev.set(key, { bytes, frames, dropped, at: now })
  if (!p) return null
  const s = (now - p.at) / 1000
  return { kbps: Math.round(((bytes - p.bytes) * 8) / 1000 / s), fps: Math.round((frames - p.frames) / s), dropped: dropped - p.dropped }
}

/** Media path to the SFU: direct (UDP/TCP) or via TURN, and the RTT. */
async function route(room: Room): Promise<Row> {
  const pubs = [...room.localParticipant.trackPublications.values(), ...[...room.remoteParticipants.values()].flatMap(p => [...p.trackPublications.values()])]
  const report = await pubs.find(p => p.track)?.track?.getRTCStatsReport()
  if (!report) return { label: tr('settings.perf.media'), detail: tr('settings.perf.noTracks', { state: room.state }) }
  let pair: any
  report.forEach((s: any) => {
    if (s.type === 'transport' && s.selectedCandidatePairId) pair ??= report.get(s.selectedCandidatePairId)
  })
  report.forEach((s: any) => {
    if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') pair ??= s
  })
  const local = pair && report.get(pair.localCandidateId)
  const rtt = pair?.currentRoundTripTime != null ? Math.round(pair.currentRoundTripTime * 1000) : null
  const how = local ? `${local.candidateType === 'relay' ? tr('settings.perf.viaTurn') : tr('settings.perf.direct')} (${local.relayProtocol ?? local.protocol})` : '?'
  return { label: tr('settings.perf.media'), detail: `${room.state} · ${how} · RTT ${rtt ?? '?'} ms`, warn: (rtt ?? 0) > 200 }
}

let longTasks = { count: 0, ms: 0 }
let lastTick = performance.now()
let busy = false

async function tick() {
  if (busy) return
  busy = true
  try {
    const now = performance.now()
    const secs = (now - lastTick) / 1000
    lastTick = now
    const avg = framePerf.frames ? framePerf.drawMs / framePerf.frames : 0
    const rows: Row[] = [
      {
        label: tr('settings.perf.map'),
        detail: tr('settings.perf.mapDetail', { fps: Math.round(framePerf.frames / secs), avg: avg.toFixed(1), max: framePerf.maxDrawMs.toFixed(1) }),
        warn: framePerf.maxDrawMs > 8,
      },
      {
        label: tr('settings.perf.stalls'),
        detail: tr('settings.perf.stallsDetail', { gap: Math.round(framePerf.maxGapMs), count: longTasks.count, ms: Math.round(longTasks.ms) }),
        warn: framePerf.maxGapMs > 100 || longTasks.ms > 200,
      },
    ]
    Object.assign(framePerf, { frames: 0, drawMs: 0, maxDrawMs: 0, maxGapMs: 0 })
    longTasks = { count: 0, ms: 0 }

    const room = getRtcRoom()
    const vids: Row[] = []
    if (!room) {
      rows.push({ label: tr('settings.perf.media'), detail: tr('settings.perf.disconnected'), warn: true })
    }
    else {
      rows.push(await route(room))
      for (const source of [Track.Source.Camera, Track.Source.ScreenShare]) {
        const track = room.localParticipant.getTrackPublication(source)?.track as LocalVideoTrack | undefined
        if (!track) continue
        const layers = (await track.getSenderStats()).filter(l => l.frameWidth).sort((a, b) => a.frameWidth - b.frameWidth)
        const parts = layers.map((l) => {
          const d = delta(`out|${source}|${l.rid}`, l.bytesSent)
          return `${l.frameWidth}×${l.frameHeight}@${Math.round(l.framesPerSecond ?? 0)}${d ? ` ${d.kbps}k` : ''}`
        })
        const limit = layers.map(l => l.qualityLimitationReason).find(r => r && r !== 'none')
        vids.push({
          label: source === Track.Source.Camera ? tr('settings.perf.myCam') : tr('settings.perf.myScreen'),
          detail: `${parts.join(' · ') || tr('settings.perf.paused')}${limit ? ` · ${limit === 'cpu' ? tr('settings.perf.limitedCpu') : limit === 'bandwidth' ? tr('settings.perf.limitedNet') : tr('settings.perf.limitedOther', { reason: limit })}` : ''}`,
          warn: !!limit,
        })
      }
      for (const p of room.remoteParticipants.values()) {
        for (const pub of p.trackPublications.values()) {
          if (pub.kind !== Track.Kind.Video || !pub.track) continue
          const s = await (pub.track as RemoteVideoTrack).getReceiverStats()
          if (!s) continue
          const d = delta(`in|${pub.trackSid}`, s.bytesReceived, s.framesDecoded, s.framesDropped)
          vids.push({
            label: tr(pub.source === Track.Source.ScreenShare ? 'settings.perf.peerScreen' : 'settings.perf.peerCam', { name: state.players[p.identity]?.name ?? '?' }),
            detail: `${s.frameWidth ?? 0}×${s.frameHeight ?? 0}@${d?.fps ?? '–'} · ${d?.kbps ?? '–'}k · ${s.decoderImplementation ?? '?'}${d?.dropped ? ` · ${tr('settings.perf.dropped', { n: d.dropped })}` : ''}`,
            warn: !!d?.dropped,
          })
        }
      }
    }
    general.value = rows
    videos.value = vids
  }
  finally {
    busy = false
  }
}

let observer: PerformanceObserver | null = null
let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  // Long tasks (>50 ms) on the main thread: Chrome/Edge only
  try {
    observer = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        longTasks.count++
        longTasks.ms += e.duration
      }
    })
    observer.observe({ type: 'longtask' })
  }
  catch {
    observer = null
  }
  timer = setInterval(() => tick().catch(err => console.warn('[perf]', err)), 1000)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="px-window pointer-events-auto w-[22rem] max-w-[calc(100vw-1rem)] space-y-2 p-2 font-mono text-[11px] leading-4">
    <div class="flex items-center justify-between">
      <span class="px-title text-[9px]">{{ t('settings.perf.title') }}</span>
      <button class="px-btn px-btn-red p-0.5" :title="t('settings.perf.close')" @click="state.diagOpen = false">
        <AppIcon name="x" />
      </button>
    </div>
    <ul class="space-y-0.5">
      <li v-for="r in general" :key="r.label" :class="r.warn ? 'text-nes-red' : 'text-paper'">
        <span class="text-paper/60">{{ r.label }}:</span> {{ r.detail }}
      </li>
    </ul>
    <ul v-if="videos.length" class="space-y-0.5 border-t-2 border-paper/20 pt-2">
      <li v-for="r in videos" :key="r.label" :class="r.warn ? 'text-nes-red' : 'text-paper'">
        <span class="text-paper/60">{{ r.label }}:</span> {{ r.detail }}
      </li>
    </ul>
  </div>
</template>
