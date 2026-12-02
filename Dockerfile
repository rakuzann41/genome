FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/web apps/web
RUN npm run build && npm prune --omit=dev

FROM rust:1-bookworm AS api
WORKDIR /build
COPY services/api/ .
RUN cargo build --release --locked --bin genome-api

FROM python:3.12-slim-bookworm AS science
COPY services/science/requirements.lock.txt /tmp/requirements.txt
RUN python -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt

FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libgomp1 tini && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web /app/node_modules node_modules
COPY --from=web /app/apps/web apps/web
COPY --from=api /build/target/release/genome-api /usr/local/bin/genome-api
COPY --from=science /opt/venv /opt/venv
COPY services/science/*.py services/science/
COPY scripts/container.mjs scripts/container.mjs
ENV NODE_ENV=production PORT=3000 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "scripts/container.mjs"]
