# The full image has the compiler that the database driver needs when no ready-made file can be fetched.
FROM node:24 AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# npm skips an optional download that fails and says nothing. Stop here if the picture library did not arrive.
RUN npm ci && node -e "require('sharp')"
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
# ORT_DISABLE_TELEMETRY stops the reading library from sending usage data.
ENV ORT_DISABLE_TELEMETRY=1 NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production HOST=0.0.0.0 PORT=8080 DATA_DIR=/data
WORKDIR /app
COPY --from=build /app ./
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["npm", "start"]
