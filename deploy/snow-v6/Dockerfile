FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY runtime/snow-v6 ./runtime/snow-v6
USER node
ENTRYPOINT ["node","runtime/snow-v6/placement.js"]
