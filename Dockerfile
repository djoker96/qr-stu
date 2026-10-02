FROM oven/bun:1.3.13 AS bun

FROM node:22-bookworm-slim AS base
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
ARG NEXT_PUBLIC_SITE_URL=https://qr-stu.com
ARG NEXT_PUBLIC_APP_URL=https://dashboard.qr-stu.com
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ARG NEXT_PUBLIC_PADDLE_CLIENT_TOKEN
ARG NEXT_PUBLIC_PADDLE_ENVIRONMENT=production
ARG NEXT_DEPLOYMENT_ID
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=$NEXT_PUBLIC_PADDLE_CLIENT_TOKEN \
    NEXT_PUBLIC_PADDLE_ENVIRONMENT=$NEXT_PUBLIC_PADDLE_ENVIRONMENT \
    NEXT_DEPLOYMENT_ID=$NEXT_DEPLOYMENT_ID
COPY package.json bun.lock tsconfig.base.json ./
COPY apps ./apps
COPY packages ./packages
RUN bun install --frozen-lockfile && bun run --filter '@qr/web' build

FROM base AS runtime
ENV NODE_ENV=production PORT=4000 HOSTNAME=0.0.0.0
RUN apt-get update && apt-get install -y --no-install-recommends inkscape libxml2-utils && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /usr/local/share/fonts/qrstu && cp /app/apps/web/public/fonts/*.ttf /usr/local/share/fonts/qrstu/ && fc-cache -f
USER node
EXPOSE 4000
CMD ["bun", "run", "--filter", "@qr/web", "start", "--", "-p", "4000", "-H", "0.0.0.0"]
