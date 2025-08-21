FROM node:20-alpine AS builder
WORKDIR /app

# copy package.json + tsconfig.json
COPY package*.json tsconfig.json ./

# install deps
RUN npm install --only=production
RUN npm install --only=development typescript @types/node @types/ws

# copy your source files
COPY index.ts ./

# compile
RUN npx tsc

# runtime image
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY package*.json ./
RUN npm install --only=production

CMD ["node", "dist/index.js"]
EXPOSE 4000
