FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY runtime/snow-v6 ./runtime/snow-v6
COPY runtime/hazards.js ./runtime/hazards.js
COPY model/exposure.js ./model/exposure.js
USER node
ENTRYPOINT ["node","runtime/snow-v6/recovery.js"]
