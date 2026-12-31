FROM node:22-alpine AS build

WORKDIR /workspace/User

COPY User/package*.json ./
RUN npm ci

COPY User ./
COPY Shared ../Shared

ARG VITE_API_URL
ARG VITE_SOCKET_URL
ARG VITE_GOOGLE_CLIENT_ID
# Navigation feature flags (src/config/features.js). Each is opt-in/opt-out per
# that module's contract, so an unset flag here simply falls through to the
# default the frontend already uses. They are forwarded as build args so a
# docker-compose env var can hide or restore a nav section without a deploy.
ARG VITE_SHOW_INTERNATIONAL
ARG VITE_SHOW_HIGHLIGHTS
ARG VITE_SHOW_CRICKET_NEWS
ARG VITE_SHOW_VIDEOS
ARG VITE_SHOW_RANKINGS
ARG VITE_SHOW_COMPARISON
ARG VITE_SHOW_BLOGS
# Verify-your-account requirement (src/config/features.js, mirrors the backend
# REQUIRE_VERIFIED_ACCOUNT flag). Unset falls through to its default (ON).
ARG VITE_REQUIRE_VERIFIED_ACCOUNT
# Google AdSense (build-time: Vite inlines VITE_* into the bundle). Ads are OFF
# unless VITE_ADS_ENABLED is literally "true" and a client id is supplied.
ARG VITE_ADS_ENABLED
ARG VITE_ADSENSE_CLIENT
ARG VITE_ADSENSE_SLOT_HOME
ARG VITE_ADSENSE_SLOT_MATCH
ARG VITE_ADSENSE_SLOT_TEAM
ARG VITE_ADSENSE_SLOT_LIST
ARG VITE_ADSENSE_SLOT_RAIL
ARG VITE_ADSENSE_TEST
# Public contact address shown on /contact. Empty keeps the in-app fallback.
ARG VITE_CONTACT_EMAIL
# Help number for "Ask on WhatsApp". Empty hides the button.
ARG VITE_HELP_WHATSAPP
# One-tap scoring screen (Brief 4). Unset keeps the previous pad (OFF default).
ARG VITE_SIMPLE_SCORER
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SOCKET_URL=$VITE_SOCKET_URL
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
ENV VITE_SHOW_INTERNATIONAL=$VITE_SHOW_INTERNATIONAL
ENV VITE_SHOW_HIGHLIGHTS=$VITE_SHOW_HIGHLIGHTS
ENV VITE_SHOW_CRICKET_NEWS=$VITE_SHOW_CRICKET_NEWS
ENV VITE_SHOW_VIDEOS=$VITE_SHOW_VIDEOS
ENV VITE_SHOW_RANKINGS=$VITE_SHOW_RANKINGS
ENV VITE_SHOW_COMPARISON=$VITE_SHOW_COMPARISON
ENV VITE_SHOW_BLOGS=$VITE_SHOW_BLOGS
ENV VITE_REQUIRE_VERIFIED_ACCOUNT=$VITE_REQUIRE_VERIFIED_ACCOUNT
ENV VITE_ADS_ENABLED=$VITE_ADS_ENABLED
ENV VITE_ADSENSE_CLIENT=$VITE_ADSENSE_CLIENT
ENV VITE_ADSENSE_SLOT_HOME=$VITE_ADSENSE_SLOT_HOME
ENV VITE_ADSENSE_SLOT_MATCH=$VITE_ADSENSE_SLOT_MATCH
ENV VITE_ADSENSE_SLOT_TEAM=$VITE_ADSENSE_SLOT_TEAM
ENV VITE_ADSENSE_SLOT_LIST=$VITE_ADSENSE_SLOT_LIST
ENV VITE_ADSENSE_SLOT_RAIL=$VITE_ADSENSE_SLOT_RAIL
ENV VITE_ADSENSE_TEST=$VITE_ADSENSE_TEST
ENV VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
ENV VITE_HELP_WHATSAPP=$VITE_HELP_WHATSAPP
ENV VITE_SIMPLE_SCORER=$VITE_SIMPLE_SCORER

RUN npm run build && test -s dist/index.html

FROM node:22-alpine AS production

RUN npm install --global serve@14.2.4

WORKDIR /app
COPY --from=build /workspace/User/dist ./dist
# dist/serve.json (source: public/serve.json) is picked up automatically by
# `serve`: no-cache for sw.js / the HTML pages / the manifest and immutable
# caching for hashed assets, so a deploy is picked up on the next visit.
# Its rewrites send each sitemap route to its own page (dist/live/index.html
# has the Live page's title and canonical) and every other path to
# dist/app.html, the SPA shell; sign-in, account and owner pages get
# dist/noindex.html (the shell with robots noindex). No `-s`: --single puts its
# own "everything -> index.html" rewrite in front of serve.json, so every
# route would get the home page again.
RUN test -s dist/index.html && test -s dist/app.html && test -s dist/noindex.html && test -s dist/live/index.html

ENV PORT=3000
EXPOSE 3000

CMD ["sh", "-c", "serve dist -l tcp://0.0.0.0:${PORT:-3000}"]
