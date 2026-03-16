const express = require("express");
const http = require("http");
const path = require("path");
const { createProxyMiddleware } = require("http-proxy-middleware");

function normalizeOrigin(origin) {
  return String(origin || "").replace(/\/+$/, "");
}

function toWebSocketOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  if (normalized.startsWith("https://")) return normalized.replace("https://", "wss://");
  if (normalized.startsWith("http://")) return normalized.replace("http://", "ws://");
  return normalized;
}

async function startLocalServer({ distDir, backendOrigin }) {
  const normalizedBackendOrigin = normalizeOrigin(backendOrigin);
  const app = express();
  const server = http.createServer(app);

  const apiProxy = createProxyMiddleware({
    target: normalizedBackendOrigin,
    changeOrigin: true,
    xfwd: true,
    secure: false,
    ws: false,
    pathRewrite: (requestPath) => `/api${requestPath}`,
  });

  const wsProxy = createProxyMiddleware({
    target: toWebSocketOrigin(normalizedBackendOrigin),
    changeOrigin: true,
    xfwd: true,
    secure: false,
    ws: true,
  });

  app.use("/api", apiProxy);
  app.use(express.static(distDir, { index: false, extensions: ["html"] }));

  app.get("*", (req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });

  server.on("upgrade", (request, socket, head) => {
    if (request.url && request.url.startsWith("/ws")) {
      wsProxy.upgrade(request, socket, head);
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Failed to determine local desktop server port");
  }

  return {
    server,
    origin: `http://127.0.0.1:${address.port}`,
  };
}

module.exports = { startLocalServer };
