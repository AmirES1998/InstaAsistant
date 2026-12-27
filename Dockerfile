FROM python:3.12-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl build-essential \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pyproject.toml poetry.lock ./
RUN python -m venv /app/.venv \
    && /app/.venv/bin/pip install --no-cache-dir -U pip poetry \
    && /app/.venv/bin/poetry install --only main --no-root

COPY web/package.json web/package-lock.json ./web/
RUN cd /app/web && npm ci

COPY poc.py worker.py schema.sql ./
COPY web ./web
RUN cd /app/web && npm run build

RUN mkdir -p /app/data/logs /app/data/media /app/data/receipts

EXPOSE 3000

CMD ["/bin/sh", "-c", "/app/.venv/bin/python /app/worker.py --recover && exec node /app/web/node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000"]
