# Chather

**Português (Brasil)** · [English](README.md)

Nuxt 4 + Tailwind 4 + SQLite ou MySQL (você escolhe). Escritório 2D com áudio/vídeo por proximidade, salas privadas,
compartilhamento de tela, chat e login. A interface está em inglês e português (Brasil); cada pessoa escolhe o idioma
na tela de login ou em ⚙️ Configurações (fica salvo num cookie; sem escolha, segue o idioma do navegador).

## Rodando

```bash
cp .env.example .env   # preencha NUXT_SESSION_PASSWORD (openssl rand -hex 32)
npm install
npm run dev            # http://localhost:3000
```

Voz/vídeo precisam do LiveKit rodando (servidor de mídia). Em desenvolvimento:

```bash
docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server:v1.13.9 --dev --bind 0.0.0.0
# no .env: NUXT_LIVEKIT_URL=ws://localhost:7880  NUXT_LIVEKIT_API_KEY=devkey  NUXT_LIVEKIT_API_SECRET=secret
```

## Banco de dados

`NUXT_DB_DRIVER` escolhe o driver (`sqlite` ou `mysql`). Sem ele, o app usa MySQL se `NUXT_MYSQL_HOST` estiver
preenchido e SQLite caso contrário. Em ambos o banco e as tabelas são criados/migrados na primeira execução.

- **SQLite**: arquivo `.data/chather.db` (troque com `NUXT_SQLITE_PATH`). Usa o `node:sqlite`, então exige Node 24+.
  Um arquivo só, sem servidor; rode uma réplica só.
- **MySQL**: `NUXT_MYSQL_HOST/PORT/USER/PASS/DATABASE`.

Migrando de MySQL para SQLite: deixe `NUXT_MYSQL_*` no `.env` e rode `npm run db:import-mysql -- --replace`.
Ele copia tudo para o arquivo SQLite (só lê do MySQL). Refaça no momento da virada, com o app parado.

Produção sem Docker: `npm run build && node --env-file=.env .output/server/index.mjs`

## Idiomas

A interface está traduzida para inglês (`en`, o padrão) e português (`pt-BR`). A escolha é um cookie (`chather_locale`),
então nada é guardado no banco. Erros do servidor e avisos enviados pelo servidor também são traduzidos.

- Os dicionários ficam em `shared/i18n/<idioma>/<namespace>.ts`, com chaves planas (`'login.title': '…'`). O inglês é a
  fonte; cada arquivo `pt-BR` precisa ter as mesmas chaves (o `vue-tsc` falha se faltar alguma).
- Em componentes: `const { t } = useT()` e `t('ns.chave', { nome })`. Fora de componentes: `tr('ns.chave')`.
  No servidor: `serverT('ns.chave')` (usa o idioma da requisição).
- Para adicionar um idioma: inclua em `LOCALES` em `shared/i18n/index.ts` e crie a pasta com um arquivo por namespace.

## Docker

```bash
cp .env.example .env        # preencha NUXT_SESSION_PASSWORD
docker compose up -d --build
```

Sobe o `app` na porta `APP_PORT` (padrão 3000), com healthcheck em `/api/health`, o **LiveKit** (servidor de mídia)
e o **coturn** (TURN) na rede do host. Com SQLite, o banco fica no volume `chather-data` (`/data/chather.db`): faça backup dele. Com MySQL, defina `NUXT_DB_DRIVER=mysql` e `NUXT_MYSQL_*` no `.env`.

Voz/vídeo (LiveKit):

- Defina `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (`openssl rand -hex 32`), `TURN_PASSWORD` e `TURN_EXTERNAL_IP`
  (IP público do servidor, usado pelo LiveKit e pelo coturn).
- Libere no firewall: **7881/TCP e 7882/UDP** (mídia do LiveKit), 3478 TCP/UDP e 49160–49999/UDP (coturn).
- O proxy HTTPS precisa repassar **`/rtc`** (WebSocket) para `livekit:7880` (o `deploy/Caddyfile` já faz isso).
  Se preferir um subdomínio, aponte-o para a porta 7880 e defina `NUXT_LIVEKIT_URL=wss://rtc.seudominio.com`.
  No Coolify (Traefik): defina `LIVEKIT_DOMAIN=rtc.seudominio.com` (só o host); os labels do serviço `livekit` no
  compose já fazem a rota com HTTPS.
- Sem as chaves, o escritório funciona, mas sem voz/vídeo (aparece um aviso).

Rode **uma réplica só** do `app`: a presença (quem está onde, conexões de voz) fica em memória.

> **HTTPS é obrigatório fora de `localhost`.** O navegador só libera câmera, microfone e tela em contexto seguro.
> Coloque atrás de um proxy com TLS (Coolify/Traefik, Nginx, Caddy) com suporte a WebSocket (`/_ws`).

## Funcionalidades

- **Painel admin** (`/admin`): todo cadastro entra no mesmo escritório (empresa padrão). O primeiro usuário vira
  **superadmin**; **admins** gerenciam os usuários. Usuários podem ser criados, bloqueados, removidos, ter a senha
  redefinida e o papel trocado.
- **Login / cadastro** (e-mail + senha com scrypt, sessão em cookie selado; papel e bloqueio sempre conferidos no banco).
- **Visual 16-bit** em pixel art gerada em código (sem assets): tiles 16×16 ampliados em escala inteira, personagens
  animados em 4 direções montados em camadas — 7 penteados, roupas, acessórios e fantasias (ninja, astronauta,
  super-herói, mago, robô e outras inspiradas em clássicos dos games), com botão 🎲 para sortear.
- **Mapa** com open space, 2 salas de reunião, diretoria, auditório, copa e lounge. Ande com WASD/setas ou clicando; scroll dá zoom.
- **Mesas individuais** (ilhas frente a frente + fileira simples): sente numa mesa livre e aperte **E** para reivindicar
  (uma por pessoa, ninguém toma a mesa de outra pessoa). Você já entra no escritório sentado nela.
  - **Espaço privado**: a faixa de 3 tiles na frente da mesa é uma área de áudio própria — quem está ali conversa só
    entre si. O dono deixa **aberta a visitas** ou **trancada** (só o dono entra; quem estiver dentro é retirado).
  - **Personalização**: acabamento, monitor, cadeira, tapete, enfeites da esquerda e da direita e a planta ao lado.
  - **Bilhetes**: perto da mesa de outra pessoa (mesmo trancada) dá para deixar um bilhete; o dono é avisado na hora
    ou quando entrar, e vê um papelzinho na mesa até ler.
- **Mural de avisos** na parede do corredor: chegue na frente e aperte **E** (ou clique nele) para ler e fixar avisos
  para todo mundo. Mostra quantos avisos novos você ainda não leu.
- **Voz/vídeo por proximidade**: conecta a ~4 tiles e desconecta a ~5,5; o volume cai com a distância.
- **Salas privadas** (🔒): todo mundo dentro da mesma sala conversa entre si, isolado de quem está fora.
- **Compartilhamento de tela** para quem está conectado com você (clique na miniatura para ampliar). Perfil para texto nítido: resolução nativa até 1440p, 15 fps; a miniatura recebe uma versão leve.
- **Painel de desempenho** (⚙️ Configurações → UI, voz e vídeo): fps do mapa, travadas, e de cada vídeo a resolução,
  fps, banda e se está limitado por CPU ou rede.
- **Atalhos configuráveis** (⚙️ Configurações → Teclas e voz, aceita combinações): T chat, P pessoas, E interagir
  (mesa, mural), J/K/L/U/I golpes. **Microfone:** segure X para falar (push-to-talk) ou X duas vezes para deixar
  aberto/fechar — o botão mostra ABERTO, PTT ou FALANDO. **Câmera:** V duas vezes.
- **Direct** (mensagem privada): na aba Pessoas, clique no balão ao lado de alguém online ou abra a aba Direct; a conversa fica salva e só os dois veem.
- **Chat** flutuante no canto (T ou Enter para digitar): **Proximidade** (quem está conectado com você), **Guilda** e
  **Todos** (os dois últimos salvos no banco).
- **Arena PvP**: ringue com soco (J/Espaço), chute (K), bola de energia (L), giro (U) e defesa (segurar I). O servidor
  decide os acertos; vida, nocaute, placar de K.O. Na arena todo mundo está no mesmo canal de voz.
- **Guildas**: times com sigla e cor (aberta, só convite ou fechada), chat e mural próprios, mural das guildas na
  parede da arena (**E** para abrir). Mesma guilda não se ataca — a não ser no modo **contra todos**.
- **Status** Disponível / Ocupado (desliga a proximidade, salas continuam) / Ausente; **reações** com as teclas 1–8.
- **Pessoas online** com localização e botão "ir até".
- Configurações: nome, cor do avatar, escolha de microfone e câmera, idioma.

## Arquitetura

- `shared/utils/office.ts` — mapa em ASCII, zonas, regras de proximidade, pathfinding. Edite aqui para mudar o escritório.
- `server/utils/realtime.ts` — estado em memória dos jogadores. **O servidor decide quem se conecta com quem**
  (proximidade/salas/status) e envia `link`/`unlink`; no `init` manda o token do LiveKit (`server/utils/livekit.ts`).
- `server/routes/_ws.ts` — WebSocket (Nitro/crossws) autenticado pela sessão.
- `app/composables/useOffice.ts` — cliente: WebSocket, voz/vídeo/tela pelo LiveKit (SFU) e mídia local. Cada faixa
  sobe uma vez só, em camadas (simulcast); cada pessoa só autoriza os seus `link`s a assinar as suas faixas (o SFU
  aplica) e só assina o que aparece na tela (voz dos links, as 6 câmeras mais próximas, telas em miniatura).
- `app/utils/pixelart.ts` — tiles em pixel art (auto-tiling de paredes, mesas, sofás, tapetes…) e mesas personalizadas.
- `app/utils/characters.ts` — personagens em camadas (cabeça, cabelo, roupa, fantasia, acessório).
- `app/components/OfficeCanvas.vue` — renderização em canvas e movimentação.
- `shared/i18n/` — dicionários de tradução (veja **Idiomas**).

## Limites conhecidos

- **Malha P2P**: cada pessoa envia mídia para cada outra conectada. Funciona bem até ~8–10 pessoas na mesma
  sala; para auditório cheio, o próximo passo seria um SFU (ex.: LiveKit/mediasoup).
- **Redes restritivas**: só STUN público por padrão. Para quem estiver em rede corporativa/4G com NAT simétrico,
  configure um TURN (ex.: coturn) em `NUXT_ICE_SERVERS`.
- Estado de presença fica em memória: rode **uma instância** do servidor.
