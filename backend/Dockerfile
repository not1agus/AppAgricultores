# Backend de CampoLivo (Node + Express). Railway lo detecta solo si el
# servicio tiene "Root Directory" = /backend.

# --- Compilación ---
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# --- Ejecución ---
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Tesseract (motor OCR de respaldo) guarda sus datos de idioma en la carpeta
# de trabajo: tiene que poder escribir en ella.
RUN chown -R node:node /app
USER node
# Railway inyecta PORT; el backend lo lee de env.PORT.
CMD ["node", "dist/server.js"]
