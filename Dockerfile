# syntax=docker/dockerfile:1

# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# --ignore-scripts: the postinstall "nuxt prepare" needs the source code (the build already does it)
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

# ---------- runtime ----------
FROM node:24-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app

# The Nitro build already ships only the required dependencies in .output/server/node_modules
COPY --from=build --chown=node:node /app/.output ./.output

# SQLite: mount a volume at /data (docker-compose already does this). Ignored if NUXT_DB_DRIVER=mysql.
RUN mkdir /data && chown node:node /data
ENV NUXT_SQLITE_PATH=/data/chather.db
VOLUME /data

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

CMD ["node", ".output/server/index.mjs"]
