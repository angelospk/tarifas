# One image for the web and the city: they share lib/ and node_modules.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
# the map changes less often than the rest: it is compressed anew only when it has
COPY tools/pack.mjs tools/
COPY public/map public/map
RUN node tools/pack.mjs
COPY public/levels public/levels
RUN node tools/pack.mjs levels
COPY . .
ARG SITE_URL BUILD_SHA
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN SITE_URL=$SITE_URL BUILD_SHA=$BUILD_SHA npx next build && rm -rf .next/cache
USER node
