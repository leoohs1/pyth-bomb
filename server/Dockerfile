# Receita do servidor de jogo do Pyth Bomb PVP pro Railway.
# É montada a partir da RAIZ do repositório (o servidor usa as regras de src/pvp/engine, que ficam fora de server/),
# mas copia só o necessário: o servidor e as regras do PVP. O site (React) não entra aqui.
FROM node:22-alpine

WORKDIR /app

# as regras do PVP são módulos modernos (import/export): avisa o Node
RUN echo '{ "type": "module", "private": true }' > package.json

COPY server/package.json server/package-lock.json ./server/
RUN npm ci --prefix server --omit=dev

COPY server/ ./server/
COPY src/pvp/engine/ ./src/pvp/engine/
COPY src/pvp/bracket.js ./src/pvp/bracket.js
COPY src/dash/loot.js ./src/dash/loot.js
COPY src/pvp/heroes.js ./src/pvp/heroes.js
COPY src/hq/engine/ ./src/hq/engine/
COPY src/xmas/engine.js src/xmas/artData.js ./src/xmas/

ENV NODE_ENV=production
CMD ["node", "server/index.js"]
