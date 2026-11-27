<script setup lang="ts">
const STEP_MS = 150
const EMOTE_MS = 3500
/** Proximity chat bubble: on-screen time grows with the text length. */
const bubbleMs = (text: string) => Math.min(10_000, 4000 + text.length * 60)
const MIN_ZOOM = 2
const MAX_ZOOM = 6

const { state, move, turn, sendEmote, canEnter, showNotice, openBoard, walkTo, attack, setBlock, ringExitBlocked, shoot, callPlayer } = useOffice()
const { is } = useKeybinds()
const { t, locale } = useT()

const wrap = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
/** CSS pixels per art pixel (always an integer, to keep the pixel art sharp). */
const zoom = ref(3)

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
}
const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const WALK_FRAMES = [1, 0, 2, 0]

const ICON_LOCK = ['.www.', 'w...w', 'w...w', 'wwwww', 'ww.ww', 'wwwww']
const STATUS_COLOR: Record<PresenceStatus, string> = { available: '#38c048', busy: '#e83a3a', away: '#f0b020', offline: '#8a8698' }
const PIXEL_FONT = '"Press Start 2P", ui-monospace, monospace'
/** FPS cap: 120/144 Hz screens would draw twice the frames with no visible gain on pixel art. */
const MIN_FRAME_MS = 1000 / 60 - 2
/** Nobody walking: 30 fps is enough (pets and slow animations lose nothing) and leaves CPU/GPU for video. */
const IDLE_FRAME_MS = 1000 / 30 - 2
/** After someone's last step, stay at 60 fps for this long. */
const MOTION_HOLD_MS = 300
/** Margin (art pixels) beyond the camera in which we still draw characters (name and bubble extend past the edge). */
const CULL_MARGIN = PX * 6
/** Away/offline: name and character faded. */
const dimmed = (p: PlayerState) => p.status === 'away' || p.status === 'offline'

const held: Dir[] = []
/** Shift held: electric scooter (outside the ring and paintball). */
let shiftHeld = false
let path: Array<{ x: number, y: number }> = []
/** Person being followed and the last tile of theirs the path was computed to. */
let following: string | null = null
let followAt = ''
/** Menu when clicking a character (position in CSS pixels inside the canvas). */
const leavePrompt = ref<{ name: string, x: number, y: number, dir: Dir } | null>(null)
const menu = ref<{ id: string, name: string, left: number, top: number } | null>(null)
let lastStep = 0
let raf = 0
let lastFrame = 0
let lastRaf = 0
/** Last frame in which someone was walking (back to 60 fps immediately). */
let lastMotionAt = 0
let dpr = 1
/** Device pixels per art pixel. */
let scale = 3
let cam = { x: 0, y: 0 }
let wheelAcc = 0
/** Fingers on the screen, for pinch zoom. */
const touches = new Map<number, { x: number, y: number }>()
let pinchDist = 0
let pinching = false
/** End of the last pinch: the leftover touch must not become a walk click. */
let pinchEndedAt = 0
/** `movedAt`: last frame in motion — the scooter does not vanish between one step and the next. */
const renderPos = new Map<string, RenderPos>()
let mapImage: HTMLCanvasElement | null = null
/** Map + claimed desks + board notes, rebuilt only when desks/notices change. */
let worldLayer: HTMLCanvasElement | null = null
let worldDirty = true
let ctx2d: CanvasRenderingContext2D | null = null
interface RenderPos { x: number, y: number, moving: boolean, movedAt: number }
/** Idle time before getting off the scooter. */
const SCOOTER_IDLE_MS = 350
/**
 * Reading without a reactive proxy in the draw loop: rAF does not track dependencies,
 * so the proxy only costs (get traps + wrapping nested objects every frame).
 * Writes still go through `state`.
 */
const raw = toRaw(state)

watch([() => state.desks, () => state.notices], () => { worldDirty = true }, { deep: true })

function renderWorldLayer() {
  if (!mapImage) return
  if (!worldLayer) {
    worldLayer = document.createElement('canvas')
    worldLayer.width = mapImage.width
    worldLayer.height = mapImage.height
  }
  const ctx = worldLayer.getContext('2d')!
  ctx.drawImage(mapImage, 0, 0)
  for (const [id, claim] of Object.entries(raw.desks)) {
    const d = deskById(id)
    if (!d) continue
    ctx.drawImage(renderClaimedDesk(d, claim.style, claim.color, claim.locked), (d.x - 1) * PX, Math.min(d.y, d.deskY) * PX)
    if (claim.notes) drawDeskNotePaper(ctx, d)
  }
  drawBoardNotes(ctx, raw.notices.map(n => n.color))
  worldDirty = false
}

// ---------------------------------------------------------------- Movement

function heldDir(): Dir | undefined {
  return held[held.length - 1]
}

function step(now: number) {
  const me = state.players[state.selfId]
  if (!me || leavePrompt.value) return
  const dir = heldDir()
  if (dir) following = null
  else if (following) followStep()
  const ahead = dir ? { x: me.x + DELTA[dir][0], y: me.y + DELTA[dir][1] } : path[0]
  // Scooter: only if the current and next tiles are outside the combat areas
  const ride = shiftHeld && !!ahead && canRideScooter(me.x, me.y) && canRideScooter(ahead.x, ahead.y)
  if (now - lastStep < (ride ? SCOOTER_STEP_MS : STEP_MS)) return
  if (state.blocking || me.hp <= 0 || me.splat) {
    path = []
    if (dir) turn(dir)
    return
  }
  if (dir) {
    path = []
    const [dx, dy] = DELTA[dir]
    if (ringExitBlocked(me.x + dx, me.y + dy)) turn(dir)
    else if (canEnter(me.x + dx, me.y + dy) && askLeaveLockedDesk(me, me.x + dx, me.y + dy, dir)) turn(dir)
    else if (canEnter(me.x + dx, me.y + dy)) move(me.x + dx, me.y + dy, dir, ride)
    else {
      turn(dir)
      warnLocked(me.x + dx, me.y + dy)
    }
    lastStep = now
  }
  else if (path.length) {
    const next = path.shift()!
    const dx = next.x - me.x
    const dy = next.y - me.y
    if (Math.abs(dx) + Math.abs(dy) !== 1 || !canEnter(next.x, next.y) || ringExitBlocked(next.x, next.y)) {
      path = []
      return
    }
    if (askLeaveLockedDesk(me, next.x, next.y, dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up')) return
    move(next.x, next.y, dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up', ride)
    lastStep = now
  }
}

/** Recomputes the path to the followed person whenever they change tile. */
function followStep() {
  const target = following ? state.players[following] : undefined
  if (!target) {
    following = null
    showNotice(tr('office.follow.left'))
    return
  }
  const at = `${target.x},${target.y}`
  if (at === followAt) return
  followAt = at
  path = pathNextTo(target.x, target.y)
}

/** A visitor inside a locked desk only leaves (and does not come back) if they confirm in the dialog. */
function askLeaveLockedDesk(me: { x: number, y: number, userId: number }, x: number, y: number, dir: Dir): boolean {
  const here = deskZoneAt(me.x, me.y)
  if (!here || deskZoneAt(x, y)?.id === here.id) return false
  const claim = state.desks[here.id]
  if (!claim?.locked || claim.userId === me.userId) return false
  leavePrompt.value = { name: claim.name, x, y, dir }
  path = []
  return true
}

function leaveConfirm() {
  const p = leavePrompt.value
  leavePrompt.value = null
  held.length = 0
  if (!p) return
  move(p.x, p.y, p.dir, false)
  lastStep = performance.now()
}

function leaveCancel() {
  leavePrompt.value = null
  held.length = 0
}

function warnLocked(x: number, y: number) {
  const desk = deskZoneAt(x, y)
  const claim = desk ? state.desks[desk.id] : undefined
  if (claim?.locked) showNotice(tr('office.deskLocked', { name: claim.name }))
}

function pathTo(x: number, y: number) {
  const me = state.players[state.selfId]
  if (!me) return []
  const p = findPath(me.x, me.y, x, y, canEnter)
  if (!p.length) warnLocked(x, y)
  return p
}

function updateRenderPositions(dt: number, now: number) {
  for (const id of renderPos.keys()) if (!raw.players[id]) renderPos.delete(id)
  for (const p of Object.values(raw.players)) {
    const speed = dt / (p.scooter ? SCOOTER_STEP_MS : STEP_MS)
    let rp = renderPos.get(p.id)
    if (!rp) {
      rp = { x: p.x, y: p.y, moving: false, movedAt: 0 }
      renderPos.set(p.id, rp)
    }
    const dx = p.x - rp.x
    const dy = p.y - rp.y
    const dist = Math.hypot(dx, dy)
    if (dist > 3 || dist <= speed) {
      if (dist > 3 && p.id === state.selfId) {
        held.length = 0
        path = []
      }
      rp.x = p.x
      rp.y = p.y
      rp.moving = dist > 0 && dist <= speed
    }
    else {
      rp.x += (dx / dist) * speed
      rp.y += (dy / dist) * speed
      rp.moving = true
    }
    if (rp.moving) rp.movedAt = lastMotionAt = now
  }
}

// ---------------------------------------------------------------- Pets

/** Each player's pet, simulated only here on the client (feet position in art pixels). */
interface PetState {
  kind: number
  style: number
  x: number
  y: number
  right: boolean
  moving: boolean
  /** Flight height, in pixels. */
  alt: number
  /** Target: behind the owner (following) or a nearby point (wandering). */
  tx: number
  ty: number
  speed: number
  nextWanderAt: number
  /** Idle animation offset, so pets do not blink together. */
  phase: number
  rows: readonly string[]
}
const pets = new Map<string, PetState>()
/** Farther than this (teleport, stairs, just joined) the pet reappears next to the owner. */
const PET_SNAP_DIST = PX * 6
/** Owner idle this long: the pet starts wandering. */
const PET_IDLE_AFTER_MS = 700
const PET_WANDER_MIN = 10
const PET_WANDER_MAX = 24

/** Character's feet, in art pixels. */
const feetX = (rp: RenderPos) => rp.x * PX + 8
const feetY = (rp: RenderPos) => rp.y * PX + 14

function pickWanderSpot(pet: PetState, p: PlayerState, rp: RenderPos, flies: boolean) {
  const floor = floorAt(p.y).id
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2
    const r = PET_WANDER_MIN + Math.random() * (PET_WANDER_MAX - PET_WANDER_MIN)
    const tx = feetX(rp) + Math.cos(a) * r
    const ty = feetY(rp) + Math.sin(a) * r * 0.6
    const tileX = Math.floor(tx / PX)
    const tileY = Math.floor((ty - 2) / PX)
    if (floorAt(tileY).id !== floor || (!flies && !isWalkable(tileX, tileY))) continue
    pet.tx = tx
    pet.ty = ty
    return
  }
}

function updatePets(dt: number, now: number) {
  for (const id of pets.keys()) if (!raw.players[id]?.pet) pets.delete(id)
  for (const p of Object.values(raw.players)) {
    const def = petDef(p.pet, p.petStyle)
    const rp = renderPos.get(p.id)
    // In combat areas the pet stays outside (waits for the owner to leave)
    if (!def || !rp || !canRideScooter(p.x, p.y)) {
      pets.delete(p.id)
      continue
    }
    const ox = feetX(rp)
    const oy = feetY(rp)
    let pet = pets.get(p.id)
    if (!pet || pet.kind !== p.pet || Math.hypot(pet.x - ox, pet.y - oy) > PET_SNAP_DIST) {
      pet = { kind: p.pet, style: p.petStyle, x: ox + 11, y: oy, right: false, moving: false, alt: def.alwaysFly ? 8 : 0, tx: ox + 11, ty: oy, speed: 0, nextWanderAt: now + 1500, phase: Math.random() * 5000, rows: def.stand }
      pets.set(p.id, pet)
    }
    pet.style = p.petStyle

    const ownerIdle = now - rp.movedAt > PET_IDLE_AFTER_MS
    if (!ownerIdle) {
      // Behind the owner and slightly to the side, so it does not vanish behind them
      const [bx, by] = DELTA[p.dir]
      pet.tx = ox - bx * 13 + (by ? 10 : 0)
      pet.ty = oy - by * 9 + (bx ? 3 : 0)
      pet.nextWanderAt = now + 500 + Math.random() * 1500
    }
    else if (now >= pet.nextWanderAt) {
      pickWanderSpot(pet, p, rp, !!def.fly)
      pet.speed = def.amble * (0.7 + Math.random() * 0.6)
      pet.nextWanderAt = now + 1500 + Math.random() * 3500
    }

    const dx = pet.tx - pet.x
    const dy = pet.ty - pet.y
    const dist = Math.hypot(dx, dy)
    // Following: speeds up as it falls behind (catches up even with the scooter)
    const speed = ownerIdle ? pet.speed : Math.min(0.4, Math.max(0.05, dist * 0.009))
    pet.moving = dist > (ownerIdle ? 0.5 : 1.5)
    if (pet.moving) {
      const stepLen = Math.min(dist, speed * dt)
      pet.x += (dx / dist) * stepLen
      pet.y += (dy / dist) * stepLen
      if (Math.abs(dx) > 0.5) pet.right = dx > 0
    }
    else if (ownerIdle && Math.abs(ox - pet.x) > 3) {
      // Idle, looks at the owner
      pet.right = ox > pet.x
    }

    const flying = !!def.fly && (def.alwaysFly || pet.moving || !ownerIdle)
    const targetAlt = flying ? 7 + Math.sin((now + pet.phase) / 260) * 1.5 : 0
    pet.alt += (targetAlt - pet.alt) * Math.min(1, dt * 0.008)

    if (def.fly && pet.alt > 1.5) pet.rows = def.fly[Math.floor(now / 120) % 2]!
    else if (pet.moving) pet.rows = def.walk[Math.floor(now / 140) % 2]!
    else {
      const [a, b] = def.idleCycle
      pet.rows = (now + pet.phase) % (a + b) < a ? def.stand : def.idle
    }
  }
}

function drawPet(ctx: CanvasRenderingContext2D, pet: PetState) {
  const sprite = petSprite(pet.kind, pet.style, pet.rows, pet.right)
  const x = Math.round(pet.x - sprite.width / 2)
  const y = Math.round(pet.y)
  // Shadow (stays on the ground when flying)
  ctx.fillStyle = 'rgba(14,11,30,0.28)'
  const sw = Math.max(4, Math.round(sprite.width * (pet.alt > 1.5 ? 0.45 : 0.7)))
  ctx.fillRect(Math.round(pet.x - sw / 2), y - 1, sw, 2)
  ctx.drawImage(sprite, x, y - sprite.height + 1 - Math.round(pet.alt))
}

// ---------------------------------------------------------------- Drawing (art space)

function drawPixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, now: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  const n = 96
  const offset = Math.floor(now / 120) % 4
  for (let i = 0; i < n; i++) {
    if ((i + offset) % 4 >= 2) continue
    const a = (i / n) * Math.PI * 2
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1)
  }
}

function drawDestMarker(ctx: CanvasRenderingContext2D, tx: number, ty: number, now: number) {
  const o = Math.floor(now / 250) % 2
  const x = tx * PX - o
  const y = ty * PX - o
  const s = PX + o * 2
  ctx.fillStyle = '#ffffff'
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [s, 0, -1, 1], [0, s, 1, -1], [s, s, -1, -1]] as const) {
    ctx.fillRect(sx > 0 ? x + cx : x + cx - 4, sy > 0 ? y + cy : y + cy - 1, 4, 1)
    ctx.fillRect(sx > 0 ? x + cx : x + cx - 1, sy > 0 ? y + cy : y + cy - 4, 1, 4)
  }
}

function drawAreaOutline(ctx: CanvasRenderingContext2D, area: Zone, now: number) {
  const x = area.x1 * PX - 1
  const y = area.y1 * PX - 1
  const w = (area.x2 - area.x1 + 1) * PX + 2
  const h = (area.y2 - area.y1 + 1) * PX + 2
  const off = Math.floor(now / 120) % 4
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  const perim = 2 * (w + h)
  for (let i = 0; i < perim; i++) {
    if ((i + off) % 4 >= 2) continue
    let px: number
    let py: number
    if (i < w) { px = x + i; py = y }
    else if (i < w + h) { px = x + w - 1; py = y + (i - w) }
    else if (i < 2 * w + h) { px = x + w - 1 - (i - w - h); py = y + h - 1 }
    else { px = x; py = y + h - 1 - (i - 2 * w - h) }
    ctx.fillRect(px, py, 1, 1)
  }
}

// ---------------------------------------------------------------- Drawing (overlay at screen resolution)

function uiUnit() {
  return Math.max(1, Math.round(dpr * 1.5))
}

function toScreen(ax: number, ay: number): [number, number] {
  return [Math.round((ax - cam.x) * scale), Math.round((ay - cam.y) * scale)]
}

// ---------------------------------------------------------------- UI sprites (cache)

/**
 * Labels and bubbles already drawn on canvas: measureText/fillText are expensive to
 * redo every frame and the content almost never changes. The key includes everything
 * that affects the drawing (text, font, scale), so a change produces a new sprite.
 */
const uiSprites = new Map<string, HTMLCanvasElement>()

function uiSprite(key: string, build: (c: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = uiSprites.get(key)
  if (!c) {
    if (uiSprites.size > 500) uiSprites.clear()
    c = document.createElement('canvas')
    build(c, c.getContext('2d')!)
    uiSprites.set(key, c)
  }
  return c
}

/** Font finished loading: sprites made with the fallback font need to be redone. */
function clearUiSprites() {
  uiSprites.clear()
}

/** Name label (with a 1 `u` outline around it). */
function nameTagSprite(p: PlayerState, isSelf: boolean) {
  const u = uiUnit()
  const fs = Math.round(11 * dpr)
  const font = `600 ${fs}px ${uiFontFamily()}`
  const key = `tag|${font}|${u}|${p.name}|${p.guild?.tag}|${p.guild?.color}|${p.status}|${p.mic}|${p.screen}|${p.ffa}|${isSelf}`
  return uiSprite(key, (c, ctx) => {
    ctx.font = font
    const tag = p.guild ? `[${p.guild.tag}] ` : ''
    const tagW = tag ? Math.ceil(ctx.measureText(tag).width) : 0
    const tw = Math.ceil(ctx.measureText(p.name).width)
    const icons = (p.mic ? 0 : 1) + (p.screen ? 1 : 0)
    const padX = 3 * u
    const w = padX * 2 + 3 * u + 2 * u + tagW + tw + icons * 10 * u
    const h = fs + 3 * u
    c.width = w + 2 * u
    c.height = h + 2 * u
    ctx.font = font
    ctx.textBaseline = 'middle'
    const x = u
    const y = u

    // "Everyone vs. everyone": red outline
    ctx.fillStyle = p.ffa ? '#e83a3a' : '#1c1830'
    ctx.fillRect(x - u, y, w + 2 * u, h)
    ctx.fillRect(x, y - u, w, h + 2 * u)
    ctx.fillStyle = isSelf ? '#ffe680' : '#f8f6ee'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = isSelf ? '#e8c050' : '#d8d4c4'
    ctx.fillRect(x, y + h - u, w, u)

    ctx.fillStyle = STATUS_COLOR[p.status]
    ctx.fillRect(x + padX, Math.round(y + h / 2 - 1.5 * u), 3 * u, 3 * u)
    ctx.fillStyle = dimmed(p) ? '#8a8698' : '#1c1830'
    let cx = x + padX + 5 * u
    if (tag && p.guild) {
      ctx.fillStyle = shade(p.guild.color, -0.25)
      ctx.fillText(tag, cx, Math.round(y + h / 2) + 1)
      cx += tagW
      ctx.fillStyle = dimmed(p) ? '#8a8698' : '#1c1830'
    }
    ctx.fillText(p.name, cx, Math.round(y + h / 2) + 1)
    cx += tw + 2 * u
    const iy = Math.round(y + h / 2 - 4 * u)
    if (!p.mic) {
      drawIcon(ctx, ICON_MIC_OFF, cx, iy, u, { w: '#1c1830', r: '#e83a3a' })
      cx += 10 * u
    }
    if (p.screen) drawIcon(ctx, ICON_SCREEN, cx, iy + u, u, { w: '#1c1830', b: '#3a7ae8' })
  })
}

/** Emote bubble (1 `u` outline around it; small tail at the bottom). */
function emoteSprite(emote: string) {
  const u = uiUnit()
  return uiSprite(`emote|${u}|${emote}`, (c, ctx) => {
    const bw = 18 * u
    const bh = 16 * u
    c.width = bw + 2 * u
    c.height = bh + 4 * u
    const bx = u
    const by = u
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(bx - u, by, bw + 2 * u, bh)
    ctx.fillRect(bx, by - u, bw, bh + 2 * u)
    ctx.fillRect(bx + bw / 2 - 2 * u, by + bh, 4 * u, 3 * u)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(bx, by, bw, bh)
    ctx.fillRect(bx + bw / 2 - u, by + bh, 2 * u, 2 * u)
    ctx.font = `${12 * u}px serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(emote, bx + bw / 2, by + bh / 2 + u)
  })
}

function drawNameTag(ctx: CanvasRenderingContext2D, p: PlayerState, ax: number, ay: number, isSelf: boolean, now: number) {
  const u = uiUnit()
  const tag = nameTagSprite(p, isSelf)
  const w = tag.width - 2 * u
  const h = tag.height - 2 * u
  const [sx, sy] = toScreen(ax + 8, ay - 11)
  const x = Math.round(sx - w / 2)
  const y = sy - h - u
  ctx.drawImage(tag, x - u, y - u)

  const em = raw.emotes[p.id]
  if (em && now - em.at < EMOTE_MS) {
    const t = (now - em.at) / EMOTE_MS
    const pop = t < 0.08 ? Math.round((1 - t / 0.08) * 4) * u : 0
    const bw = 18 * u
    const bh = 16 * u
    const bx = Math.round(sx - bw / 2)
    const by = y - bh - 6 * u + pop - Math.round(t * 6) * u
    ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1
    ctx.drawImage(emoteSprite(em.emote), bx - u, by - u)
    ctx.globalAlpha = 1
  }

  const bubble = raw.bubbles[p.id]
  if (bubble) {
    const dur = bubbleMs(bubble.text)
    if (now - bubble.at >= dur) delete state.bubbles[p.id]
    // with an emote on screen, the bubble goes on top of it
    else drawSpeechBubble(ctx, bubble.text, sx, em && now - em.at < EMOTE_MS ? y - 26 * u : y - 4 * u, (now - bubble.at) / dur)
  }
}

/** Wraps the text into up to `maxLines` lines that fit in `maxW` (ellipsis at the end if it overflows). */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  const words = text.replace(/\s+/g, ' ').split(' ')
  for (let i = 0; i < words.length; i++) {
    let word = words[i]!
    // word longer than a whole line: break in the middle
    while (ctx.measureText(word).width > maxW) {
      let cut = word.length - 1
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxW) cut--
      if (line) lines.push(line)
      lines.push(word.slice(0, cut))
      line = ''
      word = word.slice(cut)
    }
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width <= maxW) line = test
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    let last = lines[maxLines - 1]!
    while (last && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1)
    lines.length = maxLines
    lines[maxLines - 1] = `${last}…`
  }
  return lines
}

/** Speech bubble above the head (`bottom` = where the tip sits). */
/** Speech bubble (1 `u` outline around it; 3 `u` tail at the bottom). */
function speechSprite(text: string) {
  const u = uiUnit()
  const fs = Math.round(11 * dpr)
  const font = `${fs}px ${uiFontFamily()}`
  return uiSprite(`speech|${font}|${u}|${dpr}|${text}`, (c, ctx) => {
    ctx.font = font
    const lines = wrapText(ctx, text, 150 * dpr, 3)
    const lh = fs + 2 * u
    const padX = 4 * u
    const padY = 3 * u
    const w = Math.ceil(Math.max(...lines.map(l => ctx.measureText(l).width))) + padX * 2
    const h = lines.length * lh + padY * 2
    c.width = w + 2 * u
    c.height = h + 4 * u
    ctx.font = font
    ctx.textBaseline = 'middle'
    const x = u
    const y = u
    const tail = x + Math.round(w / 2)
    // outline + tail
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(x - u, y, w + 2 * u, h)
    ctx.fillRect(x, y - u, w, h + 2 * u)
    ctx.fillRect(tail - 2 * u, y + h, 4 * u, 3 * u)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y, w, h)
    ctx.fillRect(tail - u, y + h, 2 * u, 2 * u)
    ctx.fillStyle = '#1c1830'
    lines.forEach((l, i) => ctx.fillText(l, x + padX, y + padY + i * lh + lh / 2 + 1))
  })
}

/** Speech bubble above the head (`bottom` = where the tip sits). */
function drawSpeechBubble(ctx: CanvasRenderingContext2D, text: string, cx: number, bottom: number, t: number) {
  const u = uiUnit()
  const s = speechSprite(text)
  const w = s.width - 2 * u
  const h = s.height - 4 * u
  const pop = t < 0.04 ? Math.round((1 - t / 0.04) * 3) * u : 0
  const x = Math.round(cx - w / 2)
  const y = bottom - h - 3 * u + pop
  ctx.globalAlpha = t > 0.9 ? (1 - t) / 0.1 : 1
  ctx.drawImage(s, x - u, y - u)
  ctx.globalAlpha = 1
}

function zoneLabelSprite(z: Zone) {
  const u = uiUnit()
  const fs = Math.max(8, Math.round(8 * dpr))
  const font = `${fs}px ${PIXEL_FONT}`
  return uiSprite(`zone|${z.id}|${locale.value}|${u}|${fs}`, (c, ctx) => {
    ctx.font = font
    const label = tr(z.labelKey).toUpperCase()
    const tw = Math.ceil(ctx.measureText(label).width)
    const lock = z.private ? 8 * u : 0
    const w = tw + lock + 6 * u
    const h = fs + 6 * u
    c.width = w
    c.height = h
    ctx.font = font
    ctx.textBaseline = 'top'
    ctx.fillStyle = 'rgba(28,24,48,0.78)'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,255,255,0.25)'
    ctx.fillRect(0, 0, w, u)
    if (z.private) drawIcon(ctx, ICON_LOCK, 3 * u, Math.round((h - 6 * u) / 2), u, { w: '#f0c860' })
    ctx.fillStyle = '#f8f6ee'
    ctx.fillText(label, 3 * u + lock, 3 * u + 1)
  })
}

function drawZoneLabels(ctx: CanvasRenderingContext2D, floor: Floor) {
  for (const z of ZONES) {
    if (floorAt(z.y1).id !== floor.id) continue
    const s = zoneLabelSprite(z)
    const [sx, sy] = toScreen(z.x1 * PX + 2, z.labelTop ? z.y1 * PX + 2 : (z.y2 + 1) * PX - 2)
    const y = z.labelTop ? sy : sy - s.height
    if (sx > ctx.canvas.width || y > ctx.canvas.height || sx + s.width < 0 || y + s.height < 0) continue
    ctx.drawImage(s, sx, y)
  }
}

/** Desk label (1 `u` outline around it). */
function deskLabelSprite(claim: DeskClaim, mine: boolean) {
  const u = uiUnit()
  const fs = Math.round(9 * dpr)
  const font = `600 ${fs}px ${uiFontFamily()}`
  const label = claim.name.split(' ')[0]!
  return uiSprite(`desk|${font}|${u}|${label}|${claim.color}|${claim.locked}|${mine}`, (c, ctx) => {
    ctx.font = font
    const tw = Math.ceil(ctx.measureText(label).width)
    const lockW = claim.locked ? 7 * u : 0
    const w = tw + 8 * u + lockW
    const h = fs + 2 * u
    c.width = w + 2 * u
    c.height = h + 2 * u
    ctx.font = font
    ctx.textBaseline = 'middle'
    const x = u
    const y = u
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u)
    ctx.fillStyle = mine ? '#ffe680' : '#f8f6ee'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = claim.color
    ctx.fillRect(x + 2 * u, Math.round(y + h / 2 - 1.5 * u), 3 * u, 3 * u)
    ctx.fillStyle = '#1c1830'
    ctx.fillText(label, x + 6 * u, Math.round(y + h / 2) + 1)
    if (claim.locked) drawIcon(ctx, ICON_LOCK, x + 7 * u + tw, Math.round(y + h / 2 - 3 * u), u, { w: '#c0384a' })
  })
}

function drawDeskLabels(ctx: CanvasRenderingContext2D, myUserId?: number) {
  const u = uiUnit()
  // Owner seated at the desk: the name label is enough
  const seated = new Set<string>()
  for (const p of Object.values(raw.players)) seated.add(`${p.userId}|${p.x}|${p.y}`)
  for (const [id, claim] of Object.entries(raw.desks)) {
    const d = deskById(id)
    if (!d) continue
    if (seated.has(`${claim.userId}|${d.x}|${d.y}`)) continue
    const s = deskLabelSprite(claim, claim.userId === myUserId)
    const w = s.width - 2 * u
    const h = s.height - 2 * u
    // Label in the hallway, on the side of the chair opposite the desk
    const facingUp = d.deskY < d.y
    const [sx, sy] = toScreen(d.x * PX + 8, facingUp ? (d.y + 1) * PX + 1 : d.y * PX - 7)
    const x = Math.round(sx - w / 2)
    const y = facingUp ? sy : sy - h
    if (x > ctx.canvas.width || y > ctx.canvas.height || x + w < 0 || y + h < 0) continue
    ctx.drawImage(s, x - u, y - u)
  }
}

/** Wall label (1 `u` outline around it). */
function wallLabelSprite(label: string, bg: string) {
  const u = uiUnit()
  const fs = Math.max(8, Math.round(8 * dpr))
  const font = `${fs}px ${PIXEL_FONT}`
  return uiSprite(`wall|${label}|${bg}|${u}|${fs}`, (c, ctx) => {
    ctx.font = font
    const w = Math.ceil(ctx.measureText(label).width) + 6 * u
    const h = fs + 6 * u
    c.width = w + 2 * u
    c.height = h + 2 * u
    ctx.font = font
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(0, 0, w + 2 * u, h + 2 * u)
    ctx.fillStyle = bg
    ctx.fillRect(u, u, w, h)
    ctx.fillStyle = '#1c1830'
    ctx.fillText(label, 4 * u, 4 * u + 1)
  })
}

/** Pixel label next to a wall board. Returns the drawn box (without the outline). */
function drawWallLabel(ctx: CanvasRenderingContext2D, label: string, tileX2: number, tileY: number, bg: string): [number, number, number, number] | null {
  const u = uiUnit()
  const s = wallLabelSprite(label, bg)
  const w = s.width - 2 * u
  const h = s.height - 2 * u
  const [x, my] = toScreen((tileX2 + 1) * PX + 2, tileY * PX + 8)
  const y = Math.round(my - h / 2)
  if (x > ctx.canvas.width || y > ctx.canvas.height || x + w < 0 || y + h < 0) return null
  ctx.drawImage(s, x - u, y - u)
  return [x, y, w, h]
}

/** Red dot with the number of unread notices. */
function badgeSprite(text: string, h: number) {
  const u = uiUnit()
  const fs = Math.max(8, Math.round(8 * dpr))
  const font = `${fs}px ${PIXEL_FONT}`
  return uiSprite(`badge|${text}|${h}|${u}|${fs}`, (c, ctx) => {
    ctx.font = font
    const bw = Math.ceil(ctx.measureText(text).width) + 4 * u
    c.width = bw + 2 * u
    c.height = h
    ctx.font = font
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(0, 0, bw + 2 * u, h)
    ctx.fillStyle = '#e83a3a'
    ctx.fillRect(u, u, bw, h - 2 * u)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(text, 3 * u, 3 * u + 1)
  })
}

function drawBoardLabel(ctx: CanvasRenderingContext2D, myUserId?: number) {
  // On the right side of the board, on the wall (above it would sit behind the name of whoever is reading)
  const box = drawWallLabel(ctx, tr('office.wall.board'), NOTICE_BOARD.x2, NOTICE_BOARD.y1, '#f0c040')
  if (!box) return
  const unseen = raw.notices.filter(n => n.at > raw.noticesSeenAt && n.userId !== myUserId).length
  if (unseen) {
    const u = uiUnit()
    const [x, y, w, h] = box
    ctx.drawImage(badgeSprite(String(Math.min(unseen, 99)), h), x + w - 2 * u, y - 5 * u)
  }
}

// ---------------------------------------------------------------- Arena

/** Moment the hit lands (the projectile takes a while to arrive). */
function fxHitTime(f: Fx & { at: number }) {
  return f.at + (f.kind === 'energy' ? f.dist * (MOVES.energy.speed ?? 60) : 90)
}

function lungeOffset(id: string, now: number): [number, number] {
  let f: (typeof raw.fx)[number] | undefined
  for (let i = raw.fx.length - 1; i >= 0 && !f; i--) {
    const x = raw.fx[i]!
    if (x.from === id && x.kind !== 'spin') f = x
  }
  if (!f || now - f.at > 140) return [0, 0]
  const [dx, dy] = DELTA[f.dir]
  const k = f.kind === 'kick' ? 4 : 3
  return [dx * k, dy * k]
}

function hitFlash(id: string, now: number): boolean {
  return raw.fx.some((f) => {
    const t = fxHitTime(f)
    return now >= t && now - t < 300 && f.hits.some(h => h.id === id)
  })
}

function drawKoStars(ctx: CanvasRenderingContext2D, cx: number, cy: number, now: number) {
  for (let i = 0; i < 3; i++) {
    const a = now / 250 + (i * Math.PI * 2) / 3
    const x = Math.round(cx + Math.cos(a) * 7)
    const y = Math.round(cy + Math.sin(a) * 2)
    ctx.fillStyle = '#f8d030'
    ctx.fillRect(x - 1, y, 3, 1)
    ctx.fillRect(x, y - 1, 1, 3)
  }
}

function drawFightFx(ctx: CanvasRenderingContext2D, now: number) {
  for (const f of raw.fx) {
    const age = now - f.at
    const [dx, dy] = DELTA[f.dir]
    const cx = f.x * PX + 8
    const cy = f.y * PX + 4
    if (f.kind === 'punch' || f.kind === 'kick') {
      const dur = f.kind === 'kick' ? 280 : 200
      if (age > dur) continue
      const t = age / dur
      const hit = f.hits.length > 0
      const size = (f.kind === 'kick' ? 9 : 6) * (hit ? 1 : 0.5) * (0.6 + t * 0.6)
      drawImpact(ctx, cx + dx * 13, cy + dy * 11, size, hit ? (f.kind === 'kick' ? '#f08a2a' : '#f8d030') : '#e8e8f0', hit ? '#ffffff' : '#c8ccd8')
    }
    else if (f.kind === 'energy') {
      const speed = MOVES.energy.speed ?? 60
      const travel = Math.min(age / speed, f.dist)
      if (age < f.dist * speed + 40) drawEnergyBall(ctx, Math.round(cx + dx * travel * PX), Math.round(cy + dy * travel * PX), now)
      const hitAge = age - f.dist * speed
      if (f.hits.length && hitAge >= 0 && hitAge < 220) {
        drawImpact(ctx, Math.round(cx + dx * f.dist * PX), Math.round(cy + dy * f.dist * PX), 7 + hitAge / 40, '#3ad0f0', '#ffffff')
      }
    }
    else if (f.kind === 'spin') {
      if (age > 320) continue
      drawPixelRing(ctx, cx, cy + 4, 6 + (age / 320) * 18, '#f4f4f8')
      drawPixelRing(ctx, cx, cy + 4, 4 + (age / 320) * 14, '#f8d030', true)
    }
  }
}

function drawHpBar(ctx: CanvasRenderingContext2D, p: PlayerState, ax: number, ay: number) {
  const u = uiUnit()
  const [sx, sy] = toScreen(ax + 8, ay - 11)
  const w = 26 * u
  const h = 3 * u
  const fs = Math.round(11 * dpr)
  const x = Math.round(sx - w / 2)
  const y = sy - fs - 9 * u - h
  const ratio = Math.max(0, p.hp) / MAX_HP
  ctx.fillStyle = '#1c1830'
  ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u)
  ctx.fillStyle = '#4a2030'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = ratio > 0.5 ? '#38c048' : ratio > 0.25 ? '#f0b020' : '#e83a3a'
  ctx.fillRect(x, y, Math.round(w * ratio), h)
}

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, w: number) {
  ctx.lineWidth = w
  ctx.strokeStyle = '#1c1830'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

function drawFightText(ctx: CanvasRenderingContext2D, now: number) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // damage numbers
  ctx.font = `${Math.round(9 * dpr)}px "Press Start 2P", ui-monospace, monospace`
  for (const f of raw.fx) {
    const t = fxHitTime(f)
    const age = now - t
    if (age < 0 || age > 900) continue
    for (const h of f.hits) {
      const target = raw.players[h.id]
      const rp = target && renderPos.get(target.id)
      if (!rp) continue
      const [sx, sy] = toScreen(rp.x * PX + 8, rp.y * PX - 4)
      ctx.globalAlpha = age > 600 ? 1 - (age - 600) / 300 : 1
      outlinedText(ctx, `-${h.dmg}`, sx + 10 * dpr, sy - (age / 900) * 24 * dpr, h.blocked ? '#c8ccd8' : '#ff5050', 4 * dpr)
    }
  }
  ctx.globalAlpha = 1
  // K.O.!
  ctx.font = `${Math.round(16 * dpr)}px "Press Start 2P", ui-monospace, monospace`
  for (const k of raw.kos) {
    const age = now - k.at
    if (age > 1500) continue
    const rp = renderPos.get(k.id)
    if (!rp) continue
    const [sx, sy] = toScreen(rp.x * PX + 8, rp.y * PX - 20)
    const pop = age < 150 ? 1.6 - (age / 150) * 0.6 : 1
    ctx.save()
    ctx.translate(sx, sy - (age / 1500) * 10 * dpr)
    ctx.scale(pop, pop)
    ctx.globalAlpha = age > 1100 ? 1 - (age - 1100) / 400 : 1
    outlinedText(ctx, 'K.O.!', 0, 0, '#f8d030', 6 * dpr)
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.textAlign = 'left'
}

// ---------------------------------------------------------------- Paintball

/** Paint splats on the floor/barricades (slowly fade after 40s). */
function drawPaint(ctx: CanvasRenderingContext2D, now: number) {
  for (const m of raw.paint) {
    const age = now - m.at
    if (age < 0 || age > 60_000) continue
    ctx.globalAlpha = age > 40_000 ? 1 - (age - 40_000) / 20_000 : 1
    drawPaintSplat(ctx, Math.round(m.x), Math.round(m.y), m.color, m.seed, age < 120 ? 0.6 + age / 300 : 1)
  }
  ctx.globalAlpha = 1
}

function drawShots(ctx: CanvasRenderingContext2D, now: number) {
  for (const s of raw.shots) {
    const age = now - s.at
    const travel = age / SHOT_SPEED_MS
    if (travel > s.dist + (s.wall ? 0.5 : 0)) continue
    const [dx, dy] = DELTA[s.dir]
    const x = Math.round((s.x + dx * travel) * PX + 8)
    const y = Math.round((s.y + dy * travel) * PX + 4)
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(x - 2, y - 1, 4, 2)
    ctx.fillRect(x - 1, y - 2, 2, 4)
    ctx.fillStyle = s.color
    ctx.fillRect(x - 1, y - 1, 2, 2)
  }
}

// ---------------------------------------------------------------- Frame

function draw(now: number) {
  const c = canvas.value
  if (!c || !mapImage) return
  // alpha: false: the background is always painted, and the browser composites the canvas without blending
  const ctx = (ctx2d ??= c.getContext('2d', { alpha: false })!)
  ctx.imageSmoothingEnabled = false
  const artW = c.width / scale
  const artH = c.height / scale
  const worldW = MAP_W * PX
  const worldH = MAP_H * PX
  if (worldDirty) renderWorldLayer()

  const me = raw.players[raw.selfId]
  const rpMe = me ? renderPos.get(me.id) : undefined
  // Only the floor of whoever is playing is shown (the camera is locked to it)
  const floor = floorAt(me?.y ?? 0)
  const floorTop = floor.y1 * PX
  const floorH = (floor.y2 - floor.y1 + 1) * PX
  if (rpMe) {
    const tx = rpMe.x * PX + PX / 2 - artW / 2
    const ty = rpMe.y * PX + PX / 2 - artH / 2
    cam = {
      x: Math.round(worldW > artW ? Math.min(Math.max(tx, 0), worldW - artW) : (worldW - artW) / 2),
      y: Math.round(floorH > artH ? Math.min(Math.max(ty, floorTop), floorTop + floorH - artH) : floorTop + (floorH - artH) / 2),
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#0e0b1e'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.setTransform(scale, 0, 0, scale, -cam.x * scale, -cam.y * scale)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, floorTop, worldW, floorH)
  ctx.clip()
  // Only the part of the map that is in the camera
  const vx = Math.max(0, cam.x)
  const vy = Math.max(floorTop, cam.y)
  const vw = Math.min(worldW, Math.ceil(cam.x + artW)) - vx
  const vh = Math.min(floorTop + floorH, Math.ceil(cam.y + artH)) - vy
  if (vw > 0 && vh > 0) ctx.drawImage(worldLayer ?? mapImage, vx, vy, vw, vh, vx, vy, vw, vh)

  drawPaint(ctx, now)

  const myArea = me ? privateAreaAt(me.x, me.y) : null
  // Rooms darken the rest of the map; desks only get an outline
  const myZone = myArea && !myArea.id.startsWith('desk:') ? myArea : null
  if (myArea && !myZone) drawAreaOutline(ctx, myArea, now)
  if (rpMe && !myArea && me?.status !== 'busy' && me?.status !== 'offline') {
    drawPixelCircle(ctx, Math.round(rpMe.x * PX) + 8, Math.round(rpMe.y * PX) + 10, LINK_IN_RADIUS * PX, now)
  }

  const dest = path[path.length - 1]
  if (dest) drawDestMarker(ctx, dest.x, dest.y, now)

  // Only people on the floor and near the camera (outside it they would not show anyway)
  const minX = cam.x - CULL_MARGIN
  const maxX = cam.x + artW + CULL_MARGIN
  const minY = cam.y - CULL_MARGIN
  const maxY = cam.y + artH + CULL_MARGIN
  const list: Array<{ p: PlayerState, rp: RenderPos }> = []
  for (const p of Object.values(raw.players)) {
    const rp = renderPos.get(p.id)
    if (!rp || floorAt(p.y).id !== floor.id) continue
    const ax = rp.x * PX
    const ay = rp.y * PX
    if (ax < minX || ax > maxX || ay < minY || ay > maxY) continue
    list.push({ p, rp })
  }
  list.sort((a, b) => a.rp.y - b.rp.y)
  // Pets enter the same depth order (feet higher up = drawn first)
  const petList: Array<{ pet: PetState, dim: boolean }> = []
  for (const { p } of list) {
    const pet = pets.get(p.id)
    if (pet) petList.push({ pet, dim: dimmed(p) })
  }
  petList.sort((a, b) => a.pet.y - b.pet.y)
  let nextPet = 0
  const drawPetsAbove = (y: number) => {
    for (; nextPet < petList.length && petList[nextPet]!.pet.y < y; nextPet++) {
      const { pet, dim } = petList[nextPet]!
      ctx.globalAlpha = dim ? 0.6 : 1
      drawPet(ctx, pet)
    }
    ctx.globalAlpha = 1
  }

  for (const { p, rp } of list) {
    drawPetsAbove(feetY(rp))
    const ax = Math.round(rp.x * PX)
    const ay = Math.round(rp.y * PX)
    const frame = rp.moving ? WALK_FRAMES[Math.floor(now / 130) % 4]! : 0
    const isSelf = p.id === raw.selfId
    const ring = isSelf ? '#ffffff' : raw.remote[p.id] ? '#5af078' : undefined
    const [lx, ly] = lungeOffset(p.id, now)
    const flashing = hitFlash(p.id, now)
    const ko = p.hp <= 0
    ctx.globalAlpha = ko ? 0.45 : flashing && Math.floor(now / 60) % 2 ? 0.25 : dimmed(p) ? 0.6 : 1
    const riding = p.scooter && performance.now() - rp.movedAt < SCOOTER_IDLE_MS
    drawCharacter(ctx, p, p.dir, ko || p.splat ? 0 : frame, ax + lx, ay + ly, ring, riding)
    ctx.globalAlpha = 1
    // painted: paint splat on the body until respawn
    if (p.splat) drawPaintSplat(ctx, ax + 8, ay + 2, p.splat, p.userId, 0.8)
    if (p.blocking) drawPixelRing(ctx, ax + 8, ay + 4, 12, '#5ad8f8', true)
    if (ko) drawKoStars(ctx, ax + 8, ay - 9, now)
  }
  drawPetsAbove(Infinity)
  drawFightFx(ctx, now)
  drawShots(ctx, now)

  if (myZone) {
    // Darken everything outside the private room
    ctx.fillStyle = 'rgba(14,11,30,0.62)'
    ctx.beginPath()
    ctx.rect(cam.x - 1, cam.y - 1, artW + 2, artH + 2)
    ctx.rect(myZone.x1 * PX, myZone.y1 * PX, (myZone.x2 - myZone.x1 + 1) * PX, (myZone.y2 - myZone.y1 + 1) * PX)
    ctx.fill('evenodd')
  }
  ctx.restore()

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  drawZoneLabels(ctx, floor)
  if (floorAt(NOTICE_BOARD.y1).id === floor.id) drawBoardLabel(ctx, me?.userId)
  if (floorAt(GUILD_BOARD.y1).id === floor.id) drawWallLabel(ctx, tr('office.wall.guilds'), GUILD_BOARD.x2, GUILD_BOARD.y1, '#b08ae8')
  if (!myZone && floor.id === FLOORS[0]!.id) drawDeskLabels(ctx, me?.userId)
  for (const { p, rp } of list) {
    if (myZone && privateAreaAt(p.x, p.y)?.id !== myZone.id) continue
    drawNameTag(ctx, p, Math.round(rp.x * PX), Math.round(rp.y * PX), p.id === raw.selfId, now)
    if (inRing(p.x, p.y)) drawHpBar(ctx, p, Math.round(rp.x * PX), Math.round(rp.y * PX))
  }
  drawFightText(ctx, now)
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  // late rAF = main thread stalled (the diagnostics panel shows the worst interval)
  if (lastRaf) framePerf.maxGapMs = Math.max(framePerf.maxGapMs, now - lastRaf)
  lastRaf = now
  const active = held.length > 0 || path.length > 0 || now - lastMotionAt < MOTION_HOLD_MS
  if (lastFrame && now - lastFrame < (active ? MIN_FRAME_MS : IDLE_FRAME_MS)) return
  const dt = lastFrame ? Math.min(now - lastFrame, 100) : 16
  lastFrame = now
  step(now)
  updateRenderPositions(dt, now)
  updatePets(dt, now)
  const t0 = performance.now()
  // Effects, reactions and knockouts store wall-clock time (Date.now), not the rAF clock
  draw(Date.now())
  const ms = performance.now() - t0
  framePerf.frames++
  framePerf.drawMs += ms
  framePerf.maxDrawMs = Math.max(framePerf.maxDrawMs, ms)
}

// ---------------------------------------------------------------- Input

function isTyping(e: Event): boolean {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

function onKeyDown(e: KeyboardEvent) {
  shiftHeld = e.shiftKey
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape') menu.value = null
  const dir = KEY_DIRS[e.code]
  if (dir) {
    e.preventDefault()
    menu.value = null
    if (!held.includes(dir)) held.push(dir)
    return
  }
  const me = state.players[state.selfId]
  if (me && inPaintballField(me.x, me.y) && is('shoot', e)) {
    // holding the key fires in sequence (the reload controls the pace)
    e.preventDefault()
    shoot()
    return
  }
  if (me && inRing(me.x, me.y)) {
    const m = MOVE_IDS.find(id => is(id, e))
    if (m) {
      e.preventDefault()
      if (!e.repeat) attack(m)
      return
    }
    if (is('block', e)) {
      setBlock(true)
      return
    }
  }
  const n = Number(e.key)
  if (n >= 1 && n <= EMOTES.length) sendEmote(EMOTES[n - 1]!)
}

function onKeyUp(e: KeyboardEvent) {
  shiftHeld = e.shiftKey
  if (is('block', e)) setBlock(false)
  const dir = KEY_DIRS[e.code]
  if (!dir) return
  const i = held.indexOf(dir)
  if (i >= 0) held.splice(i, 1)
}

function onBlur() {
  held.length = 0
  shiftHeld = false
  setBlock(false)
}

/** Another person under the point (art pixels); if overlapping, the frontmost one. */
function playerAt(ax: number, ay: number, floorId: number): PlayerState | null {
  let best: PlayerState | null = null
  let bestY = -Infinity
  for (const p of Object.values(raw.players)) {
    const rp = renderPos.get(p.id)
    if (!rp || p.id === raw.selfId || floorAt(p.y).id !== floorId) continue
    const x = rp.x * PX
    const y = rp.y * PX
    // sprite: 16px wide, head ~10px above the tile
    if (ax >= x && ax < x + PX && ay >= y - 10 && ay < y + PX && rp.y > bestY) {
      best = p
      bestY = rp.y
    }
  }
  return best
}

function openMenu(p: PlayerState, left: number, top: number) {
  const w = wrap.value
  menu.value = {
    id: p.id,
    name: p.name,
    left: Math.max(4, Math.min(left, (w?.clientWidth ?? left) - 150)),
    top: Math.max(4, Math.min(top, (w?.clientHeight ?? top) - 100)),
  }
}

function menuCall() {
  if (menu.value) callPlayer(menu.value.id)
  menu.value = null
}

function menuFollow() {
  const m = menu.value
  menu.value = null
  if (!m) return
  following = m.id
  followAt = ''
  showNotice(tr('office.follow.start', { name: m.name }))
}

function onClick(e: MouseEvent) {
  menu.value = null
  if (Date.now() - pinchEndedAt < 400) return
  const me = state.players[state.selfId]
  const c = canvas.value
  if (!me || !c) return
  const rect = c.getBoundingClientRect()
  const ax = ((e.clientX - rect.left) * dpr) / scale + cam.x
  const ay = ((e.clientY - rect.top) * dpr) / scale + cam.y
  const clicked = playerAt(ax, ay, floorAt(me.y).id)
  if (clicked) {
    openMenu(clicked, e.clientX - rect.left, e.clientY - rect.top)
    return
  }
  following = null
  const tx = Math.floor(ax / PX)
  const ty = Math.floor(ay / PX)
  // Click on the board: opens it if close, otherwise walks to the front of it
  if (isGuildBoardTile(tx, ty)) {
    if (nearGuildBoard(me.x, me.y)) state.guildsOpen = true
    else walkTo(Math.round((GUILD_BOARD.x1 + GUILD_BOARD.x2) / 2), GUILD_BOARD.y2 + 1, true)
    return
  }
  if (isNoticeBoardTile(tx, ty)) {
    if (nearNoticeBoard(me.x, me.y)) openBoard()
    else walkTo(Math.round((NOTICE_BOARD.x1 + NOTICE_BOARD.x2) / 2), NOTICE_BOARD.y2 + 1, true)
    return
  }
}

function onWheel(e: WheelEvent) {
  e.preventDefault()
  menu.value = null
  wheelAcc += e.deltaY
  if (Math.abs(wheelAcc) < 60) return
  setZoom(zoom.value + (wheelAcc > 0 ? -1 : 1))
  wheelAcc = 0
}

function setZoom(next: number) {
  zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
}

function touchDistance() {
  const [a, b] = [...touches.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}

/** Two-finger pinch: changes the zoom in integer steps, like the mouse wheel. */
function onPointerDown(e: PointerEvent) {
  if (e.pointerType !== 'touch') return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (touches.size === 2) {
    pinching = true
    pinchDist = touchDistance()
  }
}

function onPointerMove(e: PointerEvent) {
  if (!touches.has(e.pointerId)) return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (touches.size !== 2 || !pinchDist) return
  const ratio = touchDistance() / pinchDist
  if (ratio > 1.3 || ratio < 0.77) {
    setZoom(zoom.value + (ratio > 1 ? 1 : -1))
    pinchDist = touchDistance()
  }
}

function onPointerUp(e: PointerEvent) {
  touches.delete(e.pointerId)
  if (touches.size < 2) pinchDist = 0
  if (pinching && !touches.size) {
    pinching = false
    pinchEndedAt = Date.now()
  }
}

function resize() {
  const c = canvas.value
  const w = wrap.value
  if (!c || !w) return
  dpr = window.devicePixelRatio || 1
  c.width = Math.round(w.clientWidth * dpr)
  c.height = Math.round(w.clientHeight * dpr)
  c.style.width = `${w.clientWidth}px`
  c.style.height = `${w.clientHeight}px`
  scale = Math.max(1, Math.round(zoom.value * dpr))
}

watch(zoom, resize)

/** Path to standing next to a person (not on top of them). */
function pathNextTo(x: number, y: number): Array<{ x: number, y: number }> {
  const me = state.players[state.selfId]
  if (!me) return []
  // Person at a desk: enter the desk area (next to them) to talk
  const desk = deskZoneAt(x, y)
  if (desk) {
    const spots = [desk.x - 1, desk.x, desk.x + 1]
      .filter(sx => sx !== x)
      .map(sx => findPath(me.x, me.y, sx, desk.y, canEnter))
      .filter(p => p.length || false)
      .sort((a, b) => a.length - b.length)
    if (spots[0]) return spots[0]
    if (me.y === desk.y && Math.abs(me.x - desk.x) <= 1) return []
  }
  // If they are at a locked desk, notify
  const p = pathTo(x, y)
  if (p.length) p.pop()
  return p
}

watch(() => state.walkTarget, (target) => {
  if (!target) return
  following = null
  path = target.exact ? pathTo(target.x, target.y) : pathNextTo(target.x, target.y)
})

let ro: ResizeObserver | null = null

onMounted(() => {
  mapImage = renderOfficeMap()
  // Smaller screens start with a lower zoom to fit more of the office
  if (Math.min(window.innerWidth, window.innerHeight) < 640) zoom.value = MIN_ZOOM
  resize()
  ro = new ResizeObserver(resize)
  ro.observe(wrap.value!)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  document.fonts?.addEventListener('loadingdone', clearUiSprites)
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onBlur)
  document.fonts?.removeEventListener('loadingdone', clearUiSprites)
})
</script>

<template>
  <div ref="wrap" class="absolute inset-0 overflow-hidden bg-[#0e0b1e]">
    <canvas
      ref="canvas"
      class="block cursor-pointer touch-none [image-rendering:pixelated]"
      @click="onClick"
      @wheel="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    />
    <div
      v-if="menu"
      class="px-window absolute z-10 flex w-36 flex-col gap-1 p-1.5"
      :style="{ left: `${menu.left}px`, top: `${menu.top}px` }"
    >
      <p class="truncate px-1 font-pixel text-[8px] text-paper/80">{{ menu.name }}</p>
      <button type="button" class="px-btn px-2 py-1 text-left text-sm" @click="menuCall">{{ t('office.menu.call') }}</button>
      <button type="button" class="px-btn px-btn-blue px-2 py-1 text-left text-sm" @click="menuFollow">{{ t('office.menu.follow') }}</button>
    </div>
    <LeaveDeskConfirm v-if="leavePrompt" :name="leavePrompt.name" @confirm="leaveConfirm" @cancel="leaveCancel" />
  </div>
</template>
