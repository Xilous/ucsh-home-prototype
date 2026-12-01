# Builds the static site, proves legacy parity, then serves it with Caddy.
# Railway passes service variables to the ARGs below at build time.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG SITE_URL=https://home.ucsh.cloud
ARG BASE_PATH=/
ARG PUBLIC_FORM_ENDPOINT=
ARG PUBLIC_NOINDEX=
ENV SITE_URL=${SITE_URL} BASE_PATH=${BASE_PATH} PUBLIC_FORM_ENDPOINT=${PUBLIC_FORM_ENDPOINT} PUBLIC_NOINDEX=${PUBLIC_NOINDEX}
# A failing parity check fails the build, so a broken site is never deployed.
RUN npm run build && npm run verify

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 8080
