import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** Tells whether there is speech in an audio stream (RMS level above a threshold). */
export function useSpeaking(stream: Ref<MediaStream | null | undefined>, enabled: Ref<boolean>) {
  const speaking = ref(false)
  let source: MediaStreamAudioSourceNode | null = null
  let analyser: AnalyserNode | null = null
  let timer: ReturnType<typeof setInterval> | null = null

  function stop() {
    if (timer) clearInterval(timer)
    timer = null
    source?.disconnect()
    source = null
    analyser = null
    speaking.value = false
  }

  function start(s: MediaStream) {
    const ctx = getAudioContext()
    if (!ctx || !s.getAudioTracks().length) return
    source = ctx.createMediaStreamSource(s)
    analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    source.connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    let hold = 0
    timer = setInterval(() => {
      if (!analyser) return
      analyser.getFloatTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += v * v
      const rms = Math.sqrt(sum / buf.length)
      if (rms > 0.02) hold = 4
      else if (hold > 0) hold--
      speaking.value = hold > 0
    }, 100)
  }

  watch([stream, enabled], ([s, on]) => {
    stop()
    if (s && on) start(s)
  }, { immediate: true })

  onBeforeUnmount(stop)
  return speaking
}
