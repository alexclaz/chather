# Chather

[Português (Brasil)](README.pt-BR.md) · **English**

Nuxt 4 + Tailwind 4 + SQLite or MySQL (your choice). A 2D office with proximity audio/video, private rooms,
screen sharing, chat and login. The interface comes in English and Portuguese (Brazil): each person picks the
language on the login screen or in ⚙️ Settings (stored in a cookie; with no choice it follows the browser language).

## Running

```bash
cp .env.example .env   # fill in NUXT_SESSION_PASSWORD (openssl rand -hex 32)
npm install
npm run dev            # http://localhost:3000
```

Voice/video need LiveKit running (the media server). In development:

```bash
docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server:v1.13.9 --dev --bind 0.0.0.0
# in .env: NUXT_LIVEKIT_URL=ws://localhost:7880  NUXT_LIVEKIT_API_KEY=devkey  NUXT_LIVEKIT_API_SECRET=secret
```

## Database

`NUXT_DB_DRIVER` picks the driver (`sqlite` or `mysql`). Without it, the app uses MySQL if `NUXT_MYSQL_HOST` is
set and SQLite otherwise. In both cases the database and tables are created/migrated on first run.

- **SQLite**: file `.data/chather.db` (change it with `NUXT_SQLITE_PATH`). Uses `node:sqlite`, so it needs Node 24+.
  A single file, no server; run a single replica.
- **MySQL**: `NUXT_MYSQL_HOST/PORT/USER/PASS/DATABASE`.

Migrating from MySQL to SQLite: keep `NUXT_MYSQL_*` in `.env` and run `npm run db:import-mysql -- --replace`.
It copies everything into the SQLite file (it only reads from MySQL). Run it again at cutover time, with the app stopped.

Production without Docker: `npm run build && node --env-file=.env .output/server/index.mjs`

## Languages

The UI is translated into English (`en`, the default) and Portuguese (`pt-BR`). The choice is a cookie
(`chather_locale`), so nothing is stored in the database. Server errors and server-pushed notices are translated too.

- Dictionaries live in `shared/i18n/<locale>/<namespace>.ts` as flat keys (`'login.title': '…'`). English is the source
  of truth; each `pt-BR` file must have the same keys (`vue-tsc` fails if one is missing).
- In components: `const { t } = useT()` then `t('ns.key', { name })`. Outside components: `tr('ns.key')`.
  On the server: `serverT('ns.key')` (uses the request's language).
- To add a language: add it to `LOCALES` in `shared/i18n/index.ts` and create a folder with one file per namespace.

## Docker

```bash
cp .env.example .env        # fill in NUXT_SESSION_PASSWORD
docker compose up -d --build
```

It starts the `app` on port `APP_PORT` (default 3000) with a healthcheck at `/api/health`, **LiveKit** (the media
server) and **coturn** (TURN) on the host network. With SQLite the database lives in the `chather-data` volume
(`/data/chather.db`): back it up. With MySQL, set `NUXT_DB_DRIVER=mysql` and `NUXT_MYSQL_*` in `.env`.

Voice/video (LiveKit):

- Set `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (`openssl rand -hex 32`), `TURN_PASSWORD` and `TURN_EXTERNAL_IP`
  (the server's public IP, used by both LiveKit and coturn).
- Open in the firewall: **7881/TCP and 7882/UDP** (LiveKit media), 3478 TCP/UDP and 49160–49999/UDP (coturn).
- The HTTPS proxy must forward **`/rtc`** (WebSocket) to `livekit:7880` (`deploy/Caddyfile` already does).
  If you prefer a subdomain, point it at port 7880 and set `NUXT_LIVEKIT_URL=wss://rtc.yourdomain.com`.
  On Coolify (Traefik): set `LIVEKIT_DOMAIN=rtc.yourdomain.com` (host only); the labels on the `livekit` service in the
  compose file already create the HTTPS route.
- Without the keys the office works, but without voice/video (a warning is shown).

Run **a single replica** of `app`: presence (who is where, voice connections) is kept in memory.

> **HTTPS is required outside `localhost`.** Browsers only allow camera, microphone and screen capture in a secure
> context. Put it behind a TLS proxy (Coolify/Traefik, Nginx, Caddy) with WebSocket support (`/_ws`).

## Features

- **Admin panel** (`/admin`): every sign-up joins the same office (the default company). The first user becomes
  **superadmin**; **admins** manage users. Users can be created, blocked, removed, have their password reset and
  their role changed.
- **Login / sign-up** (email + scrypt-hashed password, sealed cookie session; role and blocked state are always checked in the database).
- **16-bit look** in pixel art generated in code (no assets): 16×16 tiles scaled by integer factors, characters
  animated in 4 directions built from layers — 7 hairstyles, outfits, accessories and costumes (ninja, astronaut,
  superhero, wizard, robot and others inspired by game classics), with a 🎲 button to randomize.
- **Map** with an open space, 2 meeting rooms, a boardroom, an auditorium, a kitchen and a lounge. Walk with WASD/arrows or by clicking; scroll to zoom.
- **Personal desks** (islands facing each other + a single row): sit at a free desk and press **E** to claim it
  (one per person; nobody can take someone else's desk). You enter the office already seated at it.
  - **Private space**: the 3-tile strip in front of the desk is its own audio area — people there talk only
    to each other. The owner leaves it **open to visitors** or **locked** (only the owner gets in; anyone inside is removed).
  - **Customization**: finish, monitor, chair, rug, left and right decorations and the plant beside it.
  - **Notes**: near someone else's desk (even a locked one) you can leave a note; the owner is notified right away
    or on their next login, and sees a little paper on the desk until they read it.
- **Notice board** on the hallway wall: stand in front of it and press **E** (or click it) to read and pin notices
  for everyone. It shows how many new notices you haven't read yet.
- **Proximity voice/video**: connects at ~4 tiles and disconnects at ~5.5; volume drops with distance.
- **Private rooms** (🔒): everyone in the same room talks to each other, isolated from those outside.
- **Screen sharing** to whoever is connected with you (click the thumbnail to enlarge). Profile tuned for crisp text: native resolution up to 1440p, 15 fps; the thumbnail gets a lightweight version.
- **Performance panel** (⚙️ Settings → UI, voice and video): map fps, stutters, and for each video the resolution,
  fps, bandwidth and whether it is limited by CPU or network.
- **Configurable shortcuts** (⚙️ Settings → Keys and voice, accepts combinations): T chat, P people, E interact
  (desk, board), J/K/L/U/I attacks. **Microphone:** hold X to talk (push-to-talk) or press X twice to leave it
  open/close it — the button shows OPEN, PTT or SPEAKING. **Camera:** V twice.
- **Direct** (private messages): in the People tab, click the bubble next to someone online or open the Direct tab; the conversation is saved and only the two of you see it.
- Floating **chat** in the corner (T or Enter to type): **Nearby** (whoever is connected with you), **Guild** and
  **Everyone** (the last two are saved in the database).
- **PvP arena**: a ring with punch (J/Space), kick (K), energy ball (L), spin (U) and block (hold I). The server
  decides hits; health, knockout, K.O. scoreboard. In the arena everyone is on the same voice channel.
- **Guilds**: teams with a tag and color (open, invite-only or closed), their own chat and board, a guild board on the
  arena wall (**E** to open). Guildmates can't attack each other — unless in **free-for-all** mode.
- **Status** Available / Busy (turns proximity off, rooms stay) / Away; **reactions** with keys 1–8.
- **Online people** with location and a "go to" button.
- Settings: name, avatar color, microphone and camera selection, language.

## Architecture

- `shared/utils/office.ts` — ASCII map, zones, proximity rules, pathfinding. Edit here to change the office.
- `server/utils/realtime.ts` — in-memory player state. **The server decides who connects to whom**
  (proximity/rooms/status) and sends `link`/`unlink`; on `init` it sends the LiveKit token (`server/utils/livekit.ts`).
- `server/routes/_ws.ts` — WebSocket (Nitro/crossws) authenticated by the session.
- `app/composables/useOffice.ts` — client: WebSocket, voice/video/screen through LiveKit (SFU) and local media. Each
  track is published once, in layers (simulcast); each person only authorizes their own `link`s to subscribe to their
  tracks (the SFU enforces it) and only subscribes to what is on screen (voice of links, the 6 closest cameras, screen thumbnails).
- `app/utils/pixelart.ts` — pixel art tiles (auto-tiling walls, desks, sofas, rugs…) and custom desks.
- `app/utils/characters.ts` — layered characters (head, hair, clothes, costume, accessory).
- `app/components/OfficeCanvas.vue` — canvas rendering and movement.
- `shared/i18n/` — translation dictionaries (see **Languages**).

## Known limits

- **P2P mesh**: each person sends media to every other connected person. It works well up to ~8–10 people in the same
  room; for a full auditorium, the next step would be an SFU (e.g. LiveKit/mediasoup).
- **Restrictive networks**: only public STUN by default. For people on a corporate network/4G with symmetric NAT,
  configure a TURN server (e.g. coturn) in `NUXT_ICE_SERVERS`.
- Presence state lives in memory: run **a single instance** of the server.
