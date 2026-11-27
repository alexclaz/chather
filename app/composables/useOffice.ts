import { markRaw, reactive } from 'vue'
import { ConnectionState, Room, RoomEvent, Track, VideoPreset, VideoQuality, type RemoteTrackPublication, type TrackPublishOptions } from 'livekit-client'

/**
 * Office state on the client: WebSocket (presence/movement/chat),
 * voice/video/screen through an SFU (LiveKit) and local media.
 *
 * The app server still decides who talks to whom (`link`/`unlink`).
 * Each person only authorizes those links to subscribe to their media (enforced by the SFU),
 * and from each link subscribes only to what shows on screen. Each track is uploaded only once,
 * in layers (simulcast); the SFU delivers to each viewer the layer that fits their tile.
 */

type Slot = 'audio' | 'cam' | 'screen'
const SLOTS: Slot[] = ['audio', 'cam', 'screen']
const SOURCE: Record<Slot, Track.Source> = { audio: Track.Source.Microphone, cam: Track.Source.Camera, screen: Track.Source.ScreenShare }

export interface RemoteMedia {
  audio: MediaStream | null
  cam: MediaStream | null
  screen: MediaStream | null
}

/** Address and token of the media room (the token comes from the app server on every `init`). */
type RtcInfo = NonNullable<Extract<ServerMessage, { t: 'init' }>['rtc']>

const DEVICE_KEYS = { mic: 'office.micDevice', cam: 'office.camDevice', speaker: 'office.speakerDevice' } as const
/** Overall volume of what I hear (0–1). */
const OUTPUT_VOLUME_KEY = 'office.outputVolume'
const NOTICES_SEEN_KEY = 'office.noticesSeenAt'
/** Disabled notices and call sound ({ off: NotifKind[], sound: boolean }). */
const NOTIFS_KEY = 'office.notifs'
/** userIds the person muted (for them only). */
const MUTED_KEY = 'office.muted'
/** Last microphone mode (reapplied on join). The camera always starts off. */
const MIC_MODE_KEY = 'office.micMode'
const LEGACY_MIC_KEY = 'office.micOn'

const state = reactive({
  connected: false,
  kicked: '',
  selfId: '',
  players: {} as Record<string, PlayerState>,
  messages: [] as ChatMessage[],
  emotes: {} as Record<string, { emote: Emote, at: number }>,
  /** Proximity chat bubbles (only reach people connected to whoever spoke). */
  bubbles: {} as Record<string, { text: string, at: number }>,
  /** Peers with an active media connection (set by the server). */
  remote: {} as Record<string, RemoteMedia>,
  /** Who is speaking now (ids, including mine); detected by the SFU, no audio analysis here. */
  speaking: [] as string[],
  local: { mic: false, cam: false, screen: false },
  localMic: null as MediaStream | null,
  localCam: null as MediaStream | null,
  localScreen: null as MediaStream | null,
  status: 'available' as PresenceStatus,
  /** off = microphone disconnected; ptt = hold the key to talk; open = always open. */
  micMode: 'ptt' as MicMode,
  /** Request to turn the camera on, awaiting confirmation. */
  camConfirm: false,
  mediaError: '',
  /** speaker = audio output (headset/speakers); '' = system default. */
  devices: { mic: '', cam: '', speaker: '' },
  /** Overall volume of the people I hear (0–1), on top of the proximity volume. */
  outputVolume: 1,
  /** The browser blocked audio until the first interaction. */
  audioLocked: false,
  /** Destination requested by the UI (e.g. "go to the person"); the canvas computes the path. */
  walkTarget: null as { x: number, y: number, exact: boolean, at: number } | null,
  /** Claimed desks: deskId → owner. */
  desks: {} as Record<string, DeskClaim>,
  /** Quick notice at the top of the screen (e.g. desk locked). */
  notice: null as { text: string, at: number } | null,
  /** Notice board (most recent first). */
  notices: [] as Notice[],
  /** Until when the person has read the board (localStorage). */
  noticesSeenAt: 0,
  boardOpen: false,
  /** Kinds of notice the person turned off, and whether a sound plays when someone calls. */
  notifOff: [] as NotifKind[],
  callSound: true,
  guildsOpen: false,
  chatOpen: true,
  /** Tab of the People panel. */
  peopleTab: 'online' as 'online' | 'direct',
  /** Direct conversation open in the People panel. */
  dmWith: null as { userId: number, name: string } | null,
  /** Unread direct messages, by userId of the sender. */
  dmUnread: {} as Record<number, number>,
  /** Request to focus the chat field (timestamp). */
  chatFocusAt: 0,
  emojiOpen: false,
  /** Side panel open (people). */
  sidePanel: null as 'people' | null,
  /** Video/performance diagnostics panel. */
  diagOpen: false,
  /** Holding the talk key (push-to-talk). `local.mic` = microphone open (open mode). */
  pttActive: false,
  /** Locally muted userIds: their audio doesn't play here. */
  muted: [] as number[],
  /** Arena: attack effects received from the server (with arrival time). */
  fx: [] as Array<Fx & { at: number }>,
  kos: [] as Array<{ id: string, by: string, at: number }>,
  /** When each attack becomes available again for me. */
  cooldowns: {} as Partial<Record<MoveId, number>>,
  blocking: false,
  /** When the wait to leave the ring while hurt ends (0 = not started). */
  ringReadyAt: 0,
  /** Paintball: shots in flight and paint splats (with the time the pellet arrives). */
  shots: [] as Array<Shot & { at: number }>,
  paint: [] as Array<{ x: number, y: number, color: string, at: number, seed: number }>,
  shotReadyAt: 0,
})

/** Version (build) of this client; compared with the server's on connect. */
let clientBuild = ''
const RELOADED_FOR_KEY = 'office.reloadedFor'

let ws: WebSocket | null = null
let wantConnected = false
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let heartbeatTimer: ReturnType<typeof setInterval> | null = null
/** Last message received from the server and last ping sent (detects "zombie" connection). */
let lastServerMsgAt = 0
let pingSentAt = 0
let micTrack: MediaStreamTrack | null = null
let camTrack: MediaStreamTrack | null = null
let screenTrack: MediaStreamTrack | null = null
let audioCtx: AudioContext | null = null

function readPref(key: string): string {
  try {
    return localStorage.getItem(key) ?? ''
  }
  catch {
    return ''
  }
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  }
  catch { /* ignore */ }
}

function send(msg: ClientMessage) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

// ---------------------------------------------------------------- Voice/video (LiveKit)

function trackFor(slot: Slot): MediaStreamTrack | null {
  if (slot === 'audio') return micTrack
  if (slot === 'cam') return camTrack
  return screenTrack
}

function slotOf(source: Track.Source): Slot | undefined {
  return SLOTS.find(slot => SOURCE[slot] === source)
}

/**
 * Camera: captures 960×720 at 24 fps. Below 960 px the SDK only makes 2 layers (the small one and the original);
 * with 960 the middle one (320×240) comes out, which is the one that fits the strip tile on a high-density screen.
 */
const CAM_CAPTURE = { width: 960, height: 720, frameRate: 24 }
/** Screen: enough fps to scroll code (sharp text matters more than motion). */
const SCREEN_MAX_FPS = 15
/** Cameras received at the same time (the closest ones in the strip); the others show the avatar. */
export const MAX_REMOTE_CAMS = 6

const PUBLISH: Record<Slot, TrackPublishOptions> = {
  // Voice needs no more than this; DTX: in silence (or with push-to-talk released) it sends almost no packets
  audio: { source: Track.Source.Microphone, audioPreset: { maxBitrate: 32_000 }, dtx: true },
  // 3 layers (160×120, 320×240, 960×720); dynacast pauses the ones nobody watches (the largest, for now always)
  cam: {
    source: Track.Source.Camera,
    videoCodec: 'vp8',
    simulcast: true,
    videoEncoding: { maxBitrate: 1_200_000, maxFramerate: 24 },
    videoSimulcastLayers: [new VideoPreset(160, 120, 90_000, 15), new VideoPreset(320, 240, 300_000, 24)],
  },
  // Screen (lots of code): enlarged, native resolution and fps drops if the network tightens; in the thumbnail, ~360p at 2 fps
  screen: {
    source: Track.Source.ScreenShare,
    videoCodec: 'vp8',
    simulcast: true,
    screenShareEncoding: { maxBitrate: 5_000_000, maxFramerate: SCREEN_MAX_FPS },
    screenShareSimulcastLayers: [new VideoPreset(640, 360, 150_000, 2)],
    degradationPreference: 'maintain-resolution',
  },
}

let room: Room | null = null
let rtcRetryTimer: ReturnType<typeof setTimeout> | null = null
const RTC_RETRY_MS = 5000
/** Peers the server connected with me (proximity/rooms): only they receive my media, and I theirs. */
const links = new Set<string>()
/** What I want to receive: cameras that show in my strip and the screen I enlarged. */
const viewing = { cams: new Set<string>(), screen: null as string | null }
/** Subscription requested per track (with autoSubscribe off, `isDesired` starts `true` without having requested anything). */
const desired = new WeakMap<RemoteTrackPublication, boolean>()

/** Only whoever the server connected with me can subscribe to my media; the SFU refuses the others. */
function syncPermissions() {
  // Connecting: apply right after connecting (before publishing any track)
  if (room?.state !== ConnectionState.Connected) return
  room.localParticipant.setTrackSubscriptionPermissions(false, [...links].map(id => ({ participantIdentity: id, allowAll: true })))
}

/** Voice always; camera only if it shows in my strip; screen as a thumbnail (or full, if I enlarged it). */
function syncPublication(id: string, pub: RemoteTrackPublication) {
  const slot = slotOf(pub.source)
  const want = !!slot && links.has(id) && (slot !== 'cam' || viewing.cams.has(id))
  if (desired.get(pub) !== want) {
    desired.set(pub, want)
    pub.setSubscribed(want)
  }
  if (!want || slot === 'audio') return
  if (slot === 'screen') pub.setVideoQuality(viewing.screen === id ? VideoQuality.HIGH : VideoQuality.LOW)
  // strip tile: 160×120 is enough on a regular screen, 320×240 on a high-density screen
  else pub.setVideoQuality(window.devicePixelRatio > 1 ? VideoQuality.MEDIUM : VideoQuality.LOW)
}

function syncSubscriptions(only?: string) {
  if (!room) return
  for (const p of room.remoteParticipants.values()) {
    if (only && p.identity !== only) continue
    for (const pub of p.trackPublications.values()) syncPublication(p.identity, pub)
  }
}

function setCamViewing(ids: string[]) {
  viewing.cams = new Set(ids)
  syncSubscriptions()
}

function setScreenViewing(id: string | null) {
  viewing.screen = id
  syncSubscriptions()
}

/** Publishes, swaps or removes the local track of a slot (queue per slot: turning on and off quickly doesn't scramble it). */
const publishing: Record<Slot, Promise<void>> = { audio: Promise.resolve(), cam: Promise.resolve(), screen: Promise.resolve() }
function publishSlot(slot: Slot) {
  const r = room
  if (!r) return
  publishing[slot] = publishing[slot].then(async () => {
    if (room !== r || r.state !== ConnectionState.Connected) return
    const track = trackFor(slot)
    const pub = r.localParticipant.getTrackPublication(SOURCE[slot])
    if (pub?.track?.mediaStreamTrack === track) return
    if (pub?.track) await r.localParticipant.unpublishTrack(pub.track, false)
    if (track) await r.localParticipant.publishTrack(track, PUBLISH[slot])
  }).catch(err => console.warn(`[rtc] publish ${slot}`, err))
}

function setRemoteTrack(id: string, source: Track.Source, stream: MediaStream | null) {
  const slot = slotOf(source)
  const remote = state.remote[id]
  if (slot && remote) remote[slot] = stream
}

async function connectRtc(info: RtcInfo | null) {
  disconnectRtc()
  if (!info) {
    state.mediaError = tr('rt.rtc.unavailable')
    return
  }
  // Signaling stays on the same domain (the proxy forwards /rtc), unless the server gives another address
  const url = info.url || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
  const r = new Room({ dynacast: true, stopLocalTrackOnUnpublish: false })
  room = r
  r.on(RoomEvent.ParticipantConnected, p => syncSubscriptions(p.identity))
    .on(RoomEvent.TrackPublished, (pub, p) => syncPublication(p.identity, pub))
    .on(RoomEvent.TrackSubscribed, (track, pub, p) => setRemoteTrack(p.identity, pub.source, markRaw(new MediaStream([track.mediaStreamTrack]))))
    .on(RoomEvent.TrackUnsubscribed, (_track, pub, p) => setRemoteTrack(p.identity, pub.source, null))
    .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      state.speaking = speakers.map(s => s.identity)
    })
    // Links that changed during the reconnection
    .on(RoomEvent.Reconnected, syncPermissions)
    // The SDK already tries to reconnect by itself; "disconnected" here means it gave up
    .on(RoomEvent.Disconnected, () => {
      if (room === r) retryRtc(info)
    })
  try {
    await r.connect(url, info.token, { autoSubscribe: false })
  }
  catch (err) {
    console.warn('[rtc] connection', err)
    if (room === r) retryRtc(info)
    return
  }
  if (room !== r) return
  if (state.mediaError === tr('rt.rtc.retrying')) state.mediaError = ''
  // Permissions before publishing: no track is open to the whole room, not even for an instant
  syncPermissions()
  for (const slot of SLOTS) publishSlot(slot)
  syncSubscriptions()
}

function retryRtc(info: RtcInfo) {
  disconnectRtc()
  state.mediaError = tr('rt.rtc.retrying')
  rtcRetryTimer = setTimeout(() => {
    if (ws?.readyState === WebSocket.OPEN) connectRtc(info)
  }, RTC_RETRY_MS)
}

function disconnectRtc() {
  if (rtcRetryTimer) clearTimeout(rtcRetryTimer)
  rtcRetryTimer = null
  const r = room
  room = null
  state.speaking = []
  for (const remote of Object.values(state.remote)) Object.assign(remote, { audio: null, cam: null, screen: null })
  // The local tracks are ours (they stay valid for the next room)
  r?.disconnect(false)
}

function linkPeer(id: string) {
  links.add(id)
  state.remote[id] ??= { audio: null, cam: null, screen: null }
  syncPermissions()
  syncSubscriptions(id)
}

function unlinkPeer(id: string) {
  if (!links.delete(id)) return
  delete state.remote[id]
  syncPermissions()
  syncSubscriptions(id)
}

function unlinkAll() {
  links.clear()
  state.remote = {}
  syncPermissions()
  syncSubscriptions()
}

/** For the diagnostics panel. */
export function getRtcRoom(): Room | null {
  return room
}

// ---------------------------------------------------------------- WebSocket

/** Ensures old styles (without new fields) get the default values. */
function normalizeClaims(desks: Record<string, DeskClaim>): Record<string, DeskClaim> {
  return Object.fromEntries(Object.entries(desks).map(([id, c]) => [id, { ...c, style: normalizeDeskStyle(c.style) }]))
}

function handleMessage(msg: ServerMessage) {
  switch (msg.t) {
    case 'init':
      if (msg.build && clientBuild && msg.build !== clientBuild && forceReload(msg.build)) return
      unlinkAll()
      state.selfId = msg.selfId
      state.players = Object.fromEntries(msg.players.map(p => [p.id, p]))
      state.desks = normalizeClaims(msg.desks)
      state.connected = true
      {
        const me = msg.players.find(p => p.id === msg.selfId)
        const mine = Object.values(state.desks).find(c => c.userId === me?.userId)
        if (mine?.notes && notifOn('note')) showNotice(tr(mine.notes > 1 ? 'rt.notes.other' : 'rt.notes.one', { n: mine.notes }), 5000)
      }
      publishMedia()
      if (state.status !== 'available') send({ t: 'status', status: state.status })
      connectRtc(msg.rtc)
      break
    case 'join':
      state.players[msg.player.id] = msg.player
      break
    case 'leave':
      delete state.players[msg.id]
      delete state.emotes[msg.id]
      delete state.bubbles[msg.id]
      unlinkPeer(msg.id)
      break
    case 'move': {
      const p = state.players[msg.id]
      if (p) Object.assign(p, { x: msg.x, y: msg.y, dir: msg.dir, scooter: !!msg.scooter })
      break
    }
    case 'update': {
      const p = state.players[msg.id]
      if (p) Object.assign(p, msg.patch)
      // Joined/left a guild: reload the history (the guild chat changes)
      if (msg.id === state.selfId && 'guild' in msg.patch) reloadMessages()
      break
    }
    case 'chat':
      if (msg.message.scope === 'nearby') {
        const from = Object.values(state.players).find(p => p.userId === msg.message.userId)
        if (from) state.bubbles[from.id] = { text: msg.message.text, at: Date.now() }
      }
      if (msg.message.scope === 'dm') {
        const self = state.players[state.selfId]
        const watching = state.sidePanel === 'people' && state.peopleTab === 'direct' && state.dmWith?.userId === msg.message.userId
        if (self && msg.message.userId !== self.userId && !watching) {
          state.dmUnread[msg.message.userId] = (state.dmUnread[msg.message.userId] ?? 0) + 1
          showNotice(`💬 ${msg.message.name}: ${msg.message.text.slice(0, 60)}`, 4000)
        }
      }
      state.messages.push(msg.message)
      if (state.messages.length > 300) state.messages.splice(0, state.messages.length - 300)
      break
    case 'desks':
      state.desks = normalizeClaims(msg.desks)
      break
    case 'notice':
      if (msg.action === 'add') {
        state.notices.unshift(msg.notice)
        if (msg.notice.userId !== state.players[state.selfId]?.userId && notifOn('board')) showNotice(tr('rt.notice.pinned', { name: msg.notice.name }), 4000)
      }
      else state.notices = state.notices.filter(n => n.id !== msg.id)
      break
    case 'toast':
      if (!notifOn(msg.kind)) break
      showNotice(msg.key ? tr(msg.key, msg.params) : (msg.text ?? ''), 4000)
      if (msg.kind === 'call' && state.callSound) playCallSound()
      break
    case 'fx': {
      const now = Date.now()
      state.fx = [...state.fx.filter(f => now - f.at < 2000), { ...msg.fx, at: now }]
      break
    }
    case 'ko': {
      const now = Date.now()
      state.kos = [...state.kos.filter(k => now - k.at < 4000), { id: msg.id, by: msg.by, at: now }]
      const victim = state.players[msg.id]?.name
      const winner = state.players[msg.by]?.name
      if (victim && winner) showNotice(tr('rt.arena.ko', { winner, victim }), 3000)
      if (msg.id === state.selfId) {
        state.blocking = false
        state.ringReadyAt = 0
      }
      break
    }
    case 'shot': {
      const now = Date.now()
      const s = msg.shot
      state.shots = [...state.shots.filter(f => now - f.at < 2000), { ...s, at: now }]
      // the splat stays where the pellet stops (in front of the barricade, if it hit one)
      const [dx, dy] = ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const)[s.dir]
      const reach = s.wall ? s.dist + 0.5 : s.dist
      const mark = { x: (s.x + dx * reach) * PX + 8, y: (s.y + dy * reach) * PX + 8, color: s.color, at: now + s.dist * SHOT_SPEED_MS, seed: Math.floor(Math.random() * 1000) }
      state.paint = [...state.paint.filter(m => now - m.at < 60_000).slice(-119), mark]
      break
    }
    case 'splat': {
      const me = state.players[state.selfId]
      const victim = state.players[msg.id]?.name
      const shooter = state.players[msg.by]?.name
      // only notifies whoever is in paintball (or who shot/was tagged)
      const here = me && zoneAt(me.x, me.y)?.id === 'paintball'
      if (victim && shooter && (here || msg.id === state.selfId || msg.by === state.selfId)) showNotice(tr('rt.arena.painted', { shooter, victim }), 2500)
      break
    }
    case 'ringWait':
      // latency margin: the client only tries to leave a bit after the server
      state.ringReadyAt = Date.now() + msg.ms + 200
      showNotice(tr('rt.arena.hurt', { s: Math.ceil(msg.ms / 1000) }), msg.ms)
      break
    case 'emote':
      state.emotes[msg.id] = { emote: msg.emote, at: Date.now() }
      break
    case 'link':
      linkPeer(msg.id)
      break
    case 'unlink':
      unlinkPeer(msg.id)
      break
    case 'kicked':
      state.kicked = msg.key ? tr(msg.key, msg.params) : (msg.reason ?? '')
      wantConnected = false
      break
    case 'pong':
      break
  }
}

/**
 * New deploy (map, rules…): reloads the page to pick up the new version.
 * Only tries once per version, to avoid a loop if something serves the old page.
 */
function forceReload(build: string): boolean {
  let tried = ''
  try {
    tried = sessionStorage.getItem(RELOADED_FOR_KEY) ?? ''
    sessionStorage.setItem(RELOADED_FOR_KEY, build)
  }
  catch { /* no sessionStorage: reload anyway */ }
  if (tried === build) return false
  wantConnected = false
  ws?.close()
  showNotice(tr('rt.newVersion'), 5000)
  setTimeout(() => location.reload(), 1200)
  return true
}

/** Periodic ping: keeps the socket alive through proxies/NAT and detects a dropped connection without "close". */
const HEARTBEAT_MS = 20_000
/** No ping response for this long: consider the connection dead and reconnect. */
const HEARTBEAT_TIMEOUT_MS = 15_000
const RECONNECT_MS = 2000

function openSocket() {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  reconnectTimer = null
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  const socket = new WebSocket(`${proto}://${location.host}/_ws`)
  ws = socket
  lastServerMsgAt = Date.now()
  pingSentAt = 0
  socket.onmessage = (e) => {
    lastServerMsgAt = Date.now()
    try {
      handleMessage(JSON.parse(e.data))
    }
    catch (err) {
      console.error('[ws] invalid message', err)
    }
  }
  socket.onclose = () => dropSocket(socket)
}

/** Discards the socket (closed or stopped responding) and schedules the reconnection. */
function dropSocket(socket: WebSocket) {
  if (ws !== socket) return
  ws = null
  state.connected = false
  disconnectRtc()
  unlinkAll()
  socket.onclose = socket.onmessage = null
  try {
    socket.close()
  }
  catch { /* ignore */ }
  if (wantConnected && !reconnectTimer) reconnectTimer = setTimeout(openSocket, RECONNECT_MS)
}

function heartbeat() {
  const socket = ws
  if (!socket || socket.readyState !== WebSocket.OPEN) return
  const now = Date.now()
  // Compared with the last ping (not a fixed interval): a background tab runs the timer far less
  if (pingSentAt > lastServerMsgAt && now - pingSentAt > HEARTBEAT_TIMEOUT_MS) {
    console.warn('[ws] no response from the server, reconnecting')
    return dropSocket(socket)
  }
  if (pingSentAt <= lastServerMsgAt) {
    pingSentAt = now
    send({ t: 'ping' })
  }
}

/** Network came back or the tab became visible again: reconnect now, without waiting for the timer. */
function reconnectNow() {
  if (!wantConnected) return
  if (!ws) return openSocket()
  heartbeat()
}

function onVisibleReconnect() {
  if (document.visibilityState === 'visible') reconnectNow()
}

/** Unlocks audio after a click/key (browser autoplay policy). */
function unlockAudio() {
  audioCtx?.resume().catch(() => {})
  for (const el of document.querySelectorAll('audio')) el.play().catch(() => {})
  if (!audioCtx || audioCtx.state === 'running') state.audioLocked = false
}

function onFirstInteraction() {
  unlockAudio()
  if (!state.audioLocked) {
    window.removeEventListener('pointerdown', onFirstInteraction)
    window.removeEventListener('keydown', onFirstInteraction)
  }
}

function savedMicMode(): MicMode {
  const saved = readPref(MIC_MODE_KEY)
  if (saved === 'off' || saved === 'ptt' || saved === 'open') return saved
  // Old preference: open microphone (default) or push-to-talk
  return readPref(LEGACY_MIC_KEY) === '0' ? 'ptt' : 'open'
}

/**
 * Joins the office directly, reapplying the last microphone mode.
 * The camera only turns on after confirmation.
 */
async function start() {
  loadNotifPrefs()
  state.devices = { mic: readPref(DEVICE_KEYS.mic), cam: readPref(DEVICE_KEYS.cam), speaker: readPref(DEVICE_KEYS.speaker) }
  const volume = Number.parseFloat(readPref(OUTPUT_VOLUME_KEY))
  state.outputVolume = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1
  try {
    const muted = JSON.parse(readPref(MUTED_KEY) || '[]')
    state.muted = Array.isArray(muted) ? muted.filter(Number.isInteger) : []
  }
  catch {
    state.muted = []
  }
  window.addEventListener('pointerdown', onFirstInteraction)
  window.addEventListener('keydown', onFirstInteraction)
  startAutoAway()
  const connecting = connect()
  await setMicMode(savedMicMode())
  await connecting
}

async function connect() {
  if (wantConnected) return
  wantConnected = true
  state.kicked = ''
  audioCtx ??= new AudioContext()
  // No await: without a user gesture the resume() promise stays pending until the first click/key
  audioCtx.resume().catch(() => {})
  if (audioCtx.state !== 'running') state.audioLocked = true
  const [history, notices] = await Promise.all([
    $fetch<ChatMessage[]>('/api/messages').catch(() => []),
    $fetch<Notice[]>('/api/notices').catch(() => []),
  ])
  state.messages = history
  state.notices = notices
  state.noticesSeenAt = Number(readPref(NOTICES_SEEN_KEY)) || 0
  openSocket()
  if (heartbeatTimer) clearInterval(heartbeatTimer)
  heartbeatTimer = setInterval(heartbeat, HEARTBEAT_MS)
  window.addEventListener('online', reconnectNow)
  document.addEventListener('visibilitychange', onVisibleReconnect)
}

function disconnect() {
  wantConnected = false
  if (reconnectTimer) clearTimeout(reconnectTimer)
  reconnectTimer = null
  if (heartbeatTimer) clearInterval(heartbeatTimer)
  heartbeatTimer = null
  window.removeEventListener('online', reconnectNow)
  document.removeEventListener('visibilitychange', onVisibleReconnect)
  ws?.close()
  ws = null
  state.connected = false
  disconnectRtc()
  unlinkAll()
  for (const t of [micTrack, camTrack, screenTrack]) t?.stop()
  micTrack = camTrack = screenTrack = null
  state.localMic = state.localCam = state.localScreen = null
  state.local = { mic: false, cam: false, screen: false }
  window.removeEventListener('pointerdown', onFirstInteraction)
  window.removeEventListener('keydown', onFirstInteraction)
  stopAutoAway()
}

// ---------------------------------------------------------------- Local media

/** Microphone actually transmitting: open (locked) or with the talk key held. */
function micLive(): boolean {
  return !!micTrack && (state.local.mic || state.pttActive)
}

function applyMicGate() {
  if (micTrack) micTrack.enabled = micLive()
}

function publishMedia() {
  const self = state.players[state.selfId]
  const media = { ...state.local, mic: micLive() }
  if (self) Object.assign(self, media)
  send({ t: 'media', ...media })
}

async function setPtt(active: boolean) {
  if (state.pttActive === active || (active && state.micMode === 'off')) return
  state.pttActive = active
  if (active && !micTrack) await acquireMic()
  applyMicGate()
  publishMedia()
}

function mediaErrorMessage(err: unknown, kind: 'mic' | 'cam' | 'screen'): string {
  const name = (err as DOMException)?.name
  const what = tr(`rt.media.what.${kind}`)
  if (name === 'NotAllowedError') return tr('rt.media.denied', { what })
  if (name === 'NotFoundError') return tr('rt.media.notFound', { what })
  if (!window.isSecureContext) return tr('rt.media.insecure', { what })
  return tr('rt.media.failed', { what })
}

async function acquireMic(): Promise<boolean> {
  const deviceId = state.devices.mic || readPref(DEVICE_KEYS.mic)
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { ideal: deviceId } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    micTrack?.stop()
    micTrack = stream.getAudioTracks()[0] ?? null
    if (micTrack) micTrack.enabled = micLive()
    state.localMic = micTrack ? markRaw(new MediaStream([micTrack])) : null
    publishSlot('audio')
    return !!micTrack
  }
  catch (err) {
    state.mediaError = mediaErrorMessage(err, 'mic')
    return false
  }
}

/** `remember = false`: automatic change (away/inactivity), doesn't become the saved preference. */
async function setMicMode(mode: MicMode, remember = true) {
  state.mediaError = ''
  if (mode === 'off') {
    // Truly disconnects: releases the device (the browser's recording indicator goes away)
    micTrack?.stop()
    micTrack = null
    state.localMic = null
    state.pttActive = false
    publishSlot('audio')
  }
  else if (!micTrack && !(await acquireMic())) {
    return
  }
  state.micMode = mode
  if (remember) writePref(MIC_MODE_KEY, mode)
  state.local.mic = mode === 'open'
  applyMicGate()
  publishMedia()
}

/** Turning the camera on goes through confirmation; turning it off is immediate. */
function requestCam(on: boolean) {
  if (on) state.camConfirm = true
  else setCam(false)
}

async function setCam(on: boolean) {
  state.camConfirm = false
  state.mediaError = ''
  if (on) {
    const deviceId = state.devices.cam || readPref(DEVICE_KEYS.cam)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: deviceId ? { ideal: deviceId } : undefined,
          width: { ideal: CAM_CAPTURE.width },
          height: { ideal: CAM_CAPTURE.height },
          frameRate: { ideal: CAM_CAPTURE.frameRate, max: CAM_CAPTURE.frameRate },
        },
      })
      camTrack?.stop()
      camTrack = stream.getVideoTracks()[0] ?? null
    }
    catch (err) {
      state.mediaError = mediaErrorMessage(err, 'cam')
      return
    }
  }
  else {
    camTrack?.stop()
    camTrack = null
  }
  state.localCam = camTrack ? markRaw(new MediaStream([camTrack])) : null
  state.local.cam = !!camTrack
  publishSlot('cam')
  publishMedia()
}

function stopScreen() {
  screenTrack?.stop()
  screenTrack = null
  state.localScreen = null
  state.local.screen = false
  publishSlot('screen')
  publishMedia()
}

async function toggleScreen() {
  if (screenTrack) return stopScreen()
  state.mediaError = ''
  try {
    // Sharp text > motion: native resolution up to 1440p (readable code) and enough fps to scroll the screen
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { max: 2560 }, height: { max: 1600 }, frameRate: { ideal: SCREEN_MAX_FPS, max: SCREEN_MAX_FPS } },
      audio: false,
    })
    screenTrack = stream.getVideoTracks()[0] ?? null
  }
  catch (err) {
    if ((err as DOMException)?.name !== 'NotAllowedError') state.mediaError = mediaErrorMessage(err, 'screen')
    return
  }
  if (!screenTrack) return
  screenTrack.contentHint = 'text'
  screenTrack.onended = () => stopScreen()
  state.localScreen = markRaw(new MediaStream([screenTrack]))
  state.local.screen = true
  publishSlot('screen')
  publishMedia()
}

async function setDevice(kind: 'mic' | 'cam' | 'speaker', deviceId: string) {
  state.devices[kind] = deviceId
  writePref(DEVICE_KEYS[kind], deviceId)
  if (kind === 'mic' && micTrack) {
    if (await acquireMic()) applyMicGate()
  }
  if (kind === 'cam' && camTrack) await setCam(true)
}

function setOutputVolume(volume: number) {
  state.outputVolume = Math.min(1, Math.max(0, volume))
  writePref(OUTPUT_VOLUME_KEY, String(state.outputVolume))
}

// ---------------------------------------------------------------- Actions

function move(x: number, y: number, dir: Dir, scooter = false) {
  const self = state.players[state.selfId]
  if (!self) return
  self.x = x
  self.y = y
  self.dir = dir
  self.scooter = scooter
  send({ t: 'move', x, y, dir, scooter })
}

function turn(dir: Dir) {
  const self = state.players[state.selfId]
  if (!self || self.dir === dir) return
  self.dir = dir
  send({ t: 'move', x: self.x, y: self.y, dir })
}

/** exact = false stops next to the destination (e.g. going to a person). */
function walkTo(x: number, y: number, exact = false) {
  state.walkTarget = { x, y, exact, at: Date.now() }
}

function myDeskId(): string | null {
  const me = state.players[state.selfId]
  if (!me) return null
  return Object.entries(state.desks).find(([, c]) => c.userId === me.userId)?.[0] ?? null
}

function claimDesk() {
  send({ t: 'desk', action: 'claim' })
}

function releaseDesk() {
  send({ t: 'desk', action: 'release' })
}

function setDeskStyle(style: DeskStyle) {
  send({ t: 'desk', action: 'style', style })
}

/** Leaving the ring while hurt requires waiting a few seconds (the server also checks). */
function ringExitBlocked(x: number, y: number): boolean {
  const me = state.players[state.selfId]
  if (!me || !ringExitNeedsWait(me, x, y, state.ringReadyAt)) return false
  send({ t: 'ringLeave' })
  return true
}

function setDeskLocked(locked: boolean) {
  send({ t: 'desk', action: locked ? 'lock' : 'unlock' })
}

/** Can the person themself enter this tile (walls + other people's locked desks)? */
function canEnter(x: number, y: number): boolean {
  const me = state.players[state.selfId]
  return !!me && canEnterTile(x, y, me.userId, id => state.desks[id], me)
}

function notifOn(kind?: NotifKind): boolean {
  return !kind || !state.notifOff.includes(kind)
}

function loadNotifPrefs() {
  try {
    const saved = JSON.parse(readPref(NOTIFS_KEY) || '{}')
    if (Array.isArray(saved.off)) state.notifOff = saved.off.filter((k: unknown) => NOTIF_KINDS.includes(k as NotifKind))
    if (typeof saved.sound === 'boolean') state.callSound = saved.sound
  }
  catch { /* defaults */ }
}

function saveNotifPrefs() {
  writePref(NOTIFS_KEY, JSON.stringify({ off: state.notifOff, sound: state.callSound }))
}

function setNotif(kind: NotifKind, on: boolean) {
  state.notifOff = on ? state.notifOff.filter(k => k !== kind) : [...new Set([...state.notifOff, kind])]
  saveNotifPrefs()
}

function setCallSound(on: boolean) {
  state.callSound = on
  saveNotifPrefs()
}

/** Two "dings" (doorbell) for whoever was called. */
function playCallSound() {
  const ctx = audioCtx
  if (!ctx || ctx.state !== 'running') return
  const t0 = ctx.currentTime
  for (const [i, freq] of [880, 1175, 880, 1175].entries()) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = t0 + i * 0.18
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.25 * Math.max(state.outputVolume, 0.2), t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.18)
  }
}

/** Calls someone (notice + sound for the person). */
function callPlayer(to: string) {
  send({ t: 'call', to })
}

let noticeTimer: ReturnType<typeof setTimeout> | null = null
function showNotice(text: string, ms = 2500) {
  if (state.notice?.text === text) return
  state.notice = { text, at: Date.now() }
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (state.notice = null), ms)
}

// ---------------------------------------------------------------- Notice board and notes

function openBoard() {
  state.boardOpen = true
  state.noticesSeenAt = Date.now()
  writePref(NOTICES_SEEN_KEY, String(state.noticesSeenAt))
}

async function postNotice(text: string, color: string) {
  await $fetch('/api/notices', { method: 'POST', body: { text, color } })
}

async function deleteNotice(id: number) {
  await $fetch(`/api/notices/${id}`, { method: 'DELETE' })
}

// ---------------------------------------------------------------- Arena

function attack(move: MoveId) {
  const me = state.players[state.selfId]
  const now = Date.now()
  if (!me || !inRing(me.x, me.y) || me.hp <= 0 || (state.cooldowns[move] ?? 0) > now) return
  state.cooldowns = { ...state.cooldowns, [move]: now + MOVES[move].cd }
  state.blocking = false
  send({ t: 'attack', move })
}

// ---------------------------------------------------------------- Paintball

function shoot() {
  const me = state.players[state.selfId]
  const now = Date.now()
  if (!me || !inPaintballField(me.x, me.y) || me.splat || state.shotReadyAt > now) return
  state.shotReadyAt = now + SHOT_CD_MS
  send({ t: 'shoot' })
}

function setFfa(on: boolean) {
  const self = state.players[state.selfId]
  if (self) self.ffa = on
  send({ t: 'ffa', on })
}

async function reloadMessages() {
  state.messages = await $fetch<ChatMessage[]>('/api/messages').catch(() => state.messages)
}

function setBlock(on: boolean) {
  const me = state.players[state.selfId]
  if (!me || (on && (!inRing(me.x, me.y) || me.hp <= 0)) || state.blocking === on) return
  state.blocking = on
  send({ t: 'block', on })
}

// ---------------------------------------------------------------- Automatic away

/** No activity in the office or speaking for this long: becomes away and turns off mic/camera/screen. */
const AUTO_AWAY_MS = 60 * 60_000
/** Open microphone, no activity and no speaking for this long: goes back to push-to-talk. */
const AUTO_MUTE_MS = 10 * 60_000
/** Short so voice is sampled almost all the time (each sample covers ~0.7 s). */
const AUTO_AWAY_CHECK_MS = 1000
/** Level (RMS) of one's own voice that counts as activity. */
const VOICE_ACTIVITY_RMS = 0.02
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

let lastActivityAt = Date.now()
/** Away because of inactivity (not by choice): goes back to available on its own. */
let autoAway = false
let autoAwayTimer: ReturnType<typeof setInterval> | null = null
let voiceProbe: { track: MediaStreamTrack, source: MediaStreamAudioSourceNode, analyser: AnalyserNode, buf: Float32Array<ArrayBuffer> } | null = null

function markActive() {
  lastActivityAt = Date.now()
  if (autoAway) returnFromAway()
}

function onVisibility() {
  if (document.visibilityState === 'visible') markActive()
}

/** Speaking on an open microphone also counts as presence (long meeting without touching the keyboard). */
function heardOwnVoice(): boolean {
  if (!micTrack || !micLive() || !audioCtx) return false
  if (voiceProbe?.track !== micTrack) {
    voiceProbe?.source.disconnect()
    const source = audioCtx.createMediaStreamSource(new MediaStream([micTrack]))
    const analyser = audioCtx.createAnalyser()
    // Large window (~0.7 s): with the tab in the background the timer runs less, and it still catches speech
    analyser.fftSize = 32768
    source.connect(analyser)
    voiceProbe = { track: micTrack, source, analyser, buf: new Float32Array(analyser.fftSize) }
  }
  voiceProbe.analyser.getFloatTimeDomainData(voiceProbe.buf)
  let sum = 0
  for (const v of voiceProbe.buf) sum += v * v
  return Math.sqrt(sum / voiceProbe.buf.length) > VOICE_ACTIVITY_RMS
}

function checkAutoAway() {
  if (heardOwnVoice()) lastActivityAt = Date.now()
  const idle = Date.now() - lastActivityAt
  if (state.micMode === 'open' && idle >= AUTO_MUTE_MS) autoMute()
  // Only people who are available go away on their own (busy/offline/away chosen manually stay as they are)
  if (state.status !== 'available' || !state.connected) return
  if (idle >= AUTO_AWAY_MS) goAway()
}

/** Forgot the microphone open: switches to push-to-talk (the device stays ready for the key). */
async function autoMute() {
  await setMicMode('ptt', false)
  showNotice(tr('rt.idleMuted'), 8000)
}

async function goAway() {
  setStatus('away')
  autoAway = true
  state.camConfirm = false
  if (state.micMode !== 'off') await setMicMode('off', false)
  if (camTrack) await setCam(false)
  if (screenTrack) stopScreen()
}

/** Back: becomes available, but mic and camera stay off until the person turns them on. */
function returnFromAway() {
  autoAway = false
  if (state.status !== 'away') return
  setStatus('available')
  showNotice(tr('rt.welcomeBack'), 7000)
}

function startAutoAway() {
  stopAutoAway()
  lastActivityAt = Date.now()
  for (const e of ACTIVITY_EVENTS) window.addEventListener(e, markActive, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  autoAwayTimer = setInterval(checkAutoAway, AUTO_AWAY_CHECK_MS)
}

function stopAutoAway() {
  for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, markActive)
  document.removeEventListener('visibilitychange', onVisibility)
  if (autoAwayTimer) clearInterval(autoAwayTimer)
  autoAwayTimer = null
  voiceProbe?.source.disconnect()
  voiceProbe = null
  autoAway = false
}

/** Mutes/unmutes someone just for me (the other person isn't told). */
function toggleMute(userId: number) {
  state.muted = state.muted.includes(userId) ? state.muted.filter(id => id !== userId) : [...state.muted, userId]
  writePref(MUTED_KEY, JSON.stringify(state.muted))
}

function focusChat() {
  state.chatOpen = true
  state.chatFocusAt = Date.now()
}

function sendDeskNote(deskId: string, text: string) {
  if (text.trim()) send({ t: 'deskNote', deskId, text })
}

function setStatus(status: PresenceStatus) {
  // Manual choice (or returning) ends the automatic away
  autoAway = false
  state.status = status
  const self = state.players[state.selfId]
  if (self) self.status = status
  send({ t: 'status', status })
}

function sendChat(scope: ChatScope, text: string, to?: number) {
  if (text.trim()) send({ t: 'chat', scope, text, to })
}

/** Opens the direct conversation with this person in the People panel (userId 0 = just the conversation list). */
function openDm(userId: number, name: string) {
  state.dmWith = userId ? { userId, name } : null
  if (userId) delete state.dmUnread[userId]
  state.peopleTab = 'direct'
  state.sidePanel = 'people'
}

function sendEmote(emote: Emote) {
  send({ t: 'emote', emote })
}

export function getAudioContext(): AudioContext | null {
  return audioCtx
}

export function useOffice() {
  clientBuild ||= useRuntimeConfig().app.buildId
  return {
    state,
    start,
    unlockAudio,
    connect,
    disconnect,
    move,
    turn,
    walkTo,
    myDeskId,
    claimDesk,
    releaseDesk,
    setDeskLocked,
    setDeskStyle,
    canEnter,
    showNotice,
    setNotif,
    setCallSound,
    callPlayer,
    openBoard,
    postNotice,
    deleteNotice,
    sendDeskNote,
    attack,
    setBlock,
    setFfa,
    shoot,
    setPtt,
    toggleMute,
    ringExitBlocked,
    focusChat,
    setStatus,
    sendChat,
    openDm,
    sendEmote,
    setMicMode,
    requestCam,
    setCam,
    toggleScreen,
    setCamViewing,
    setScreenViewing,
    setDevice,
    setOutputVolume,
  }
}
