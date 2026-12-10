# TundukKids MVP: один контейнер — API (модульный монолит) и мобильный веб-клиент
FROM node:22-alpine
ENV NODE_ENV=production PORT=8080 WEB_DIR=/app/frontend/public
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/src ./src
COPY frontend /app/frontend
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "src/server.js"]
