FROM node:20-slim

# mediasoup requires build tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip make g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY tsconfig.json ./
COPY src/ ./src/

RUN npm run build

EXPOSE 3000
EXPOSE 40000-40100/udp

CMD ["node", "dist/index.js"]
