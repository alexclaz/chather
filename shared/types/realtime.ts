import type { MessageKey, MessageParams } from '#shared/i18n'

export type Dir = 'up' | 'down' | 'left' | 'right'
export type PresenceStatus = 'available' | 'busy' | 'away' | 'offline'
/** Microphone: disconnected, push-to-talk or always open (client only). */
export type MicMode = 'off' | 'ptt' | 'open'
export type ChatScope = 'global' | 'nearby' | 'guild' | 'dm'

/** Kinds of notice each person can turn on/off in settings. */
export const NOTIF_KINDS = ['call', 'note', 'board', 'guildBoard', 'guildJoin', 'guildLeave'] as const
export type NotifKind = typeof NOTIF_KINDS[number]

export interface GuildBadge {
  id: number
  name: string
  tag: string
  color: string
}

export const EMOTES = ['👋', '👍', '❤️', '😂', '🎉', '☕', '✋', '❓'] as const
export type Emote = typeof EMOTES[number]

export interface PlayerState {
  id: string
  userId: number
  name: string
  color: string
  hair: number
  skin: number
  hairStyle: number
  outfit: number
  accessory: number
  /** Pet that follows the character (0 = none). */
  pet: number
  /** Pet breed/color (PETS[pet].styles). */
  petStyle: number
  x: number
  y: number
  dir: Dir
  status: PresenceStatus
  mic: boolean
  cam: boolean
  screen: boolean
  /** PvP arena */
  hp: number
  kos: number
  blocking: boolean
  /** "Free-for-all": hits and gets hit even by members of the same guild. */
  ffa: boolean
  guild: GuildBadge | null
  /** Paintball: hits, and the paint color of whoever tagged you (out of the game until respawn). */
  pbHits: number
  splat: string | null
  /** Riding an electric scooter (Shift, outside combat areas). */
  scooter: boolean
}

export interface DeskClaim {
  userId: number
  name: string
  color: string
  /** Locked: only the owner can enter the desk area. */
  locked: boolean
  style: DeskStyle
  /** Unread notes left for the owner. */
  notes: number
}

export interface DeskNote {
  id: number
  fromUserId: number
  fromName: string
  fromColor: string
  text: string
  at: number
  read: boolean
}

export type DeskAction = 'claim' | 'release' | 'lock' | 'unlock' | 'style'

export interface Notice {
  id: number
  userId: number
  name: string
  text: string
  /** Paper color (NOTE_COLORS). */
  color: string
  at: number
}

export interface ChatMessage {
  id: string
  scope: ChatScope
  userId: number
  name: string
  color: string
  text: string
  at: number
  /** Private message: who receives it. */
  to?: number
  toName?: string
}

export type ClientMessage =
  | { t: 'move', x: number, y: number, dir: Dir, scooter?: boolean }
  | { t: 'status', status: PresenceStatus }
  | { t: 'media', mic: boolean, cam: boolean, screen: boolean }
  /** `to`: recipient's userId (only in the 'dm' scope). */
  | { t: 'chat', scope: ChatScope, text: string, to?: number }
  | { t: 'emote', emote: Emote }
  /** claim: claims the desk you are sitting at; release: gives yours back; lock/unlock: locks/unlocks yours. */
  | { t: 'desk', action: DeskAction, style?: DeskStyle }
  /** Leaves a note on another person's desk (must be near it). */
  | { t: 'deskNote', deskId: string, text: string }
  /** Calls someone on the same floor (notice + sound). */
  | { t: 'call', to: string }
  | { t: 'attack', move: MoveId }
  | { t: 'block', on: boolean }
  | { t: 'ffa', on: boolean }
  /** Paintball: shoots in the direction you are facing. */
  | { t: 'shoot' }
  /** Asks to leave the ring while hurt (starts the wait). */
  | { t: 'ringLeave' }
  /** Heartbeat: the server replies with `pong`. */
  | { t: 'ping' }

export type ServerMessage =
  /**
   * `build`: server version; differing from the client's = new deploy, the page reloads.
   * `rtc`: media room (LiveKit) with identity = `selfId`; empty `url` = same domain. null = not configured.
   */
  | { t: 'init', selfId: string, players: PlayerState[], desks: Record<string, DeskClaim>, build: string, rtc: { url: string, token: string } | null }
  | { t: 'desks', desks: Record<string, DeskClaim> }
  | { t: 'notice', action: 'add', notice: Notice }
  | { t: 'notice', action: 'remove', id: number }
  | { t: 'fx', fx: Fx }
  | { t: 'ko', id: string, by: string }
  | { t: 'shot', shot: Shot }
  /** Paintball: `by` tagged `id`. */
  | { t: 'splat', id: string, by: string }
  /** Quick on-screen notice (e.g. a note arrived). */
  | { t: 'toast', text?: string, key?: MessageKey, params?: MessageParams, kind?: NotifKind }
  | { t: 'join', player: PlayerState }
  | { t: 'leave', id: string }
  | { t: 'move', id: string, x: number, y: number, dir: Dir, scooter?: boolean }
  | { t: 'update', id: string, patch: Partial<PlayerState> }
  | { t: 'chat', message: ChatMessage }
  | { t: 'emote', id: string, emote: Emote }
  /** The server decides who talks to whom (proximity / rooms); media goes through LiveKit. */
  | { t: 'link', id: string }
  | { t: 'unlink', id: string }
  | { t: 'kicked', reason?: string, key?: MessageKey, params?: MessageParams }
  /** Hurt: can only leave the ring in `ms` milliseconds. */
  | { t: 'ringWait', ms: number }
  | { t: 'pong' }
