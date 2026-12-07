FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY --chown=1000:1000 runtime ./runtime
COPY --chown=1000:1000 model ./model
COPY --chown=1000:1000 engine.js ./engine.js
USER 1000:1000
ENTRYPOINT ["node","runtime/snow-v6/deployment-process.js"]
