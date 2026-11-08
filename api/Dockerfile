FROM node:24-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./
# --ignore-scripts: no dependency can run install-time code during the build.
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Explicit paths, so .env, certs or stray files can never land in the image.
COPY server.js ./
COPY config ./config
COPY controllers ./controllers
COPY middleware ./middleware
COPY models ./models
COPY routes ./routes
COPY services ./services
COPY utils ./utils
COPY scripts ./scripts

USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "require('https').get({ host: 'localhost', port: 4000, path: '/api/health', rejectUnauthorized: false }, (res) => process.exit(res.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"]

CMD ["node", "server.js"]
