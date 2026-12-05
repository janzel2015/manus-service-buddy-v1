FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js index.html styles.css app.js manus-routes.json ./
COPY lib ./lib
COPY api ./api
COPY assets ./assets

EXPOSE 3000
CMD ["node", "server.js"]
