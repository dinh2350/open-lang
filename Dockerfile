# The Agent. It stands at the root, not in apps/agent, because LiveKit Cloud
# builds the Dockerfile of the folder it is given, and the Agent needs the
# workspace's lockfile and shared package.
FROM node:24-slim AS dependencies
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installing would set up the git hooks, which an image has no use for.
RUN npm pkg delete scripts.prepare
COPY apps/agent/package.json apps/agent/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --prod --filter "@open-lang/agent..."

FROM node:24-slim
# LiveKit's native client checks certificates with the system's list.
RUN apt-get update \
  && apt-get install --yes --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app/apps/agent
COPY --from=dependencies /app /app
# Node runs the TypeScript as it is.
COPY packages/shared/src /app/packages/shared/src
COPY apps/agent/src src
USER node
CMD ["node", "src/main.ts", "start"]
