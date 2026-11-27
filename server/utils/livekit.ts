import { createHmac } from 'node:crypto'

/** The SDK renews the token by itself while the person is connected; this lifetime only applies to (re)joining. */
const TOKEN_TTL_S = 12 * 60 * 60

const b64url = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url')

/**
 * Access to the company's media room (LiveKit): HS256 JWT with identity = the player's id on the WebSocket.
 * Only those who went through the authenticated WebSocket get in; who receives whose media is decided by the `link`s
 * (each client only authorizes its own links to subscribe to its tracks). null = LiveKit not configured.
 */
export function livekitAccess(identity: string, name: string, companyId: number): { url: string, token: string } | null {
  const { url, apiKey, apiSecret } = useRuntimeConfig().livekit
  if (!apiKey || !apiSecret) return null
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    iss: apiKey,
    sub: identity,
    name,
    nbf: now - 10,
    exp: now + TOKEN_TTL_S,
    video: {
      room: `company-${companyId}`,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canUpdateOwnMetadata: false,
      canPublishSources: ['microphone', 'camera', 'screen_share'],
    },
  })}`
  const signature = createHmac('sha256', apiSecret).update(body).digest('base64url')
  return { url, token: `${body}.${signature}` }
}
