FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json ./
COPY packages ./packages
COPY backend ./backend
RUN npm install
RUN npm run build --workspace=@unilink/shared
RUN npm run prisma:generate --workspace=backend
RUN npm run build --workspace=backend

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/prisma ./backend/prisma
COPY --from=builder /app/backend/package.json ./backend/package.json
EXPOSE 4000
CMD ["node", "backend/dist/main.js"]
