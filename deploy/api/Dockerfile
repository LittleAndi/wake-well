# Keeps the sleep logs. Node runs the TypeScript files as they are, and there are no packages.
# Build from the top folder: docker build -f deploy/api/Dockerfile .
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
WORKDIR /app
COPY server/main.ts server/server.ts ./
ENV NODE_ENV=production LOG_FOLDER=/data
USER 1000
CMD ["node", "main.ts"]
