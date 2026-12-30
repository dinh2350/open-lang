# The backend, built from the repository root:
#   docker build --file apps/backend/Dockerfile .
FROM node:24-slim AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installing would set up the git hooks, which an image has no use for.
RUN npm pkg delete scripts.prepare
COPY apps/backend/package.json apps/backend/
COPY packages/shared/package.json packages/shared/

FROM base AS build
# Installing generates the Prisma client, which needs the schema.
COPY tsconfig.base.json ./
COPY apps/backend apps/backend
COPY packages/shared packages/shared
RUN pnpm install --frozen-lockfile --filter "@open-lang/backend..."
RUN pnpm --filter @open-lang/backend exec nest build

FROM base AS production-dependencies
# The only install script is the one that generates the Prisma client, which
# the build stage did; argon2 uses the binary it ships with.
RUN pnpm install --frozen-lockfile --prod --ignore-scripts \
  --filter "@open-lang/backend..."

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app/apps/backend
COPY --from=production-dependencies /app /app
# Node runs the shared package's TypeScript as it is.
COPY packages/shared/src /app/packages/shared/src
COPY --from=build /app/apps/backend/dist dist
USER node
CMD ["node", "dist/main.js"]
