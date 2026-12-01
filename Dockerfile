FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY index.js tracker-store.js ./
COPY return/ ./return/
COPY opencall/ ./opencall/
USER node
EXPOSE 2224
CMD ["node", "index.js"]
