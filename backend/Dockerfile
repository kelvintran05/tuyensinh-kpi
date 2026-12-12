FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY . .
RUN npm run build

ENV PORT=4010
EXPOSE 4010

CMD ["sh", "-c", "npx prisma migrate deploy && npm run seed:production && node dist/main.js"]
