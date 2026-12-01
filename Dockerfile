# syntax=docker/dockerfile:1.14
FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --chmod=644 package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chmod=644 index.js tracker-store.js ./
COPY --chmod=u=rwX,go=rX return/ ./return/
COPY --chmod=u=rwX,go=rX opencall/ ./opencall/
USER node
EXPOSE 2224
CMD ["node", "index.js"]
