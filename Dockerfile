# syntax=docker/dockerfile:1
FROM node:26.15.1-trixie-slim AS dependencies
WORKDIR /app
RUN npm install --global pnpm@12.31.0
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --prod --store-dir /pnpm-store

FROM docker:29.10.2-cli AS docker-cli

FROM node:26.15.1-trixie-slim AS runtime
LABEL org.opencontainers.image.source=https://github.com/anishshobithps/coderun
ENV NODE_ENV=production
WORKDIR /app
COPY --link --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --link --from=dependencies /app/node_modules ./node_modules
COPY --link package.json ./
COPY --link src ./src
USER node
CMD ["node", "src/index.ts"]
