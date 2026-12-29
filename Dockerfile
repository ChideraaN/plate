FROM node:24-slim AS app
WORKDIR /app
COPY app/package*.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:24-slim
WORKDIR /srv
ENV NODE_ENV=production PORT=8080
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=app /app/dist/app/browser ./public
USER node
EXPOSE 8080
CMD ["node", "src/index.ts"]
