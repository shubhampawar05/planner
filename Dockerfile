FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DATABASE_PATH=/data/planner.db
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist
RUN apk add --no-cache su-exec && mkdir /data
EXPOSE 8787
# Hosts mount disks owned by root: hand the disk to "node", then run as "node".
CMD ["sh", "-c", "chown -R node:node /data && exec su-exec node node server/index.ts"]
