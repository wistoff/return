FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chown=node:node index.js tracker-store.js ./
COPY --chown=node:node return/ ./return/
COPY --chown=node:node opencall/ ./opencall/
USER node
EXPOSE 2224
CMD ["node", "index.js"]
