# One image for the web and the city: they share lib/ and node_modules.
# The map, packed for the way to the browser. On its own, so that it is made again only when the map changes.
FROM node:24-slim AS packed
COPY tools/pack.mjs /
COPY public/map /map
RUN nice -n 19 node /pack.mjs /map /packed

FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
COPY --from=packed /packed public/map
ARG SITE_URL BUILD_SHA
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN SITE_URL=$SITE_URL BUILD_SHA=$BUILD_SHA npx next build && rm -rf .next/cache
USER node
