FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 PREVIEW=0 SECURE_COOKIE=1 DB_FILE=/app/data/pilot.db
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --include=optional --omit=dev --ignore-scripts --no-audit --no-fund && node -e "require('web-push')" && npm cache clean --force && mkdir -p /app/data /app/backups && chown node:node /app/data /app/backups
COPY *.js ./
COPY src/ ./src/
COPY dist/ ./dist/
RUN chmod a+r package*.json *.js && chmod -R a+rX dist src
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/api/state').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.js"]
