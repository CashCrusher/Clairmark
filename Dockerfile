# Clairmark — image de production reproductible (Node 22 + Chromium + next start).
# Un seul processus Node sert l'application ; les audits tournent dans ce processus.
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PORT=3001 \
    CLAIRMARK_DATA_DIR=/app/data

WORKDIR /app

# Dépendances Node (dont Playwright, utilisé par le moteur d'audit).
COPY package.json package-lock.json ./
RUN npm ci

# Chromium + bibliothèques système (libnss3, libatk, libgbm, polices…).
RUN npx playwright install --with-deps chromium

# Code de l'application, puis build de production.
COPY . .
RUN npm run build

# Utilisateur non root ; seul /app/data est écrit au runtime (volume).
RUN groupadd --system --gid 10001 clairmark \
    && useradd --system --uid 10001 --gid clairmark --create-home clairmark \
    && mkdir -p /app/data \
    && chown -R clairmark:clairmark /app/data

USER clairmark

EXPOSE 3001
VOLUME ["/app/data"]

# next start écoute sur le port fourni par PORT (3001 par défaut).
CMD ["sh", "-c", "exec npx next start -p ${PORT:-3001}"]
