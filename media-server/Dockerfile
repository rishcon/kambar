FROM node:20-alpine

# mediasoup requires build tools
RUN apk add --no-cache python3 py3-pip make g++ linux-headers

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY tsconfig.json ./
COPY src/ ./src/

RUN npm run build

EXPOSE 3000
EXPOSE 40000-40100/udp

CMD ["node", "dist/index.js"]
