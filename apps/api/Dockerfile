# ---- Stage 1: Build ----
FROM node:22-alpine AS build

RUN corepack enable && corepack prepare pnpm@10.28.2 --activate

WORKDIR /app

# Copy dependency manifests first for layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY apps/api/package.json apps/api/package.json

# Install all dependencies (including devDependencies for build)
RUN pnpm install --frozen-lockfile

# Copy API source code
COPY apps/api apps/api

# Build the API
RUN pnpm --filter @finance-data/api build

# ---- Stage 2: Production ----
FROM node:22-alpine AS production

ENV NODE_ENV=production

WORKDIR /app

# Copy built output and production dependencies
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/api/node_modules ./node_modules
COPY --from=build /app/node_modules ./root_node_modules
COPY --from=build /app/apps/api/package.json ./package.json

# Merge root hoisted node_modules (pnpm hoists some deps to root)
# Symlinks from app node_modules reference root, so we need both
ENV NODE_PATH=/app/root_node_modules:/app/node_modules

EXPOSE 3001

CMD ["node", "dist/server.js"]
