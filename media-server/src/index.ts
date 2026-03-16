import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import cors from "cors";
import * as mediasoup from "mediasoup";
import { config } from "./config";
import { Room } from "./Room";

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

// mediasoup workers pool
const workers: mediasoup.types.Worker[] = [];
let workerIdx = 0;

// rooms: roomId -> Room
const rooms = new Map<string, Room>();

async function createWorkers() {
  const { numWorkers, workerSettings } = config.mediasoup;
  for (let i = 0; i < numWorkers; i++) {
    const worker = await mediasoup.createWorker(workerSettings);
    worker.on("died", (error) => {
      console.error(`Worker died: ${error.message}`);
      process.exit(1);
    });
    workers.push(worker);
    console.log(`Worker ${i + 1}/${numWorkers} created`);
  }
}

function getNextWorker(): mediasoup.types.Worker {
  const worker = workers[workerIdx % workers.length];
  workerIdx++;
  return worker;
}

async function getOrCreateRoom(roomId: string): Promise<Room> {
  if (rooms.has(roomId)) return rooms.get(roomId)!;

  const worker = getNextWorker();
  const router = await worker.createRouter(config.mediasoup.routerOptions);
  const room = new Room(roomId, router);
  rooms.set(roomId, room);
  console.log(`Room created: ${roomId}`);
  return room;
}

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", rooms: rooms.size, workers: workers.length });
});

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);
  let currentRoomId: string | null = null;

  socket.on("joinRoom", async ({ roomId, userId }, callback) => {
    try {
      const room = await getOrCreateRoom(roomId);
      room.addPeer(socket.id, userId);
      currentRoomId = roomId;
      socket.join(roomId);

      // Notify others
      socket.to(roomId).emit("peerJoined", { peerId: socket.id, userId });

      callback({ routerRtpCapabilities: room.getRtpCapabilities() });
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("createTransport", async ({ roomId, direction }, callback) => {
    try {
      const room = rooms.get(roomId);
      if (!room) return callback({ error: "Room not found" });

      const transport = await room.createWebRtcTransport(
        socket.id,
        config.mediasoup.webRtcTransportOptions as any
      );

      callback({
        id: transport.id,
        iceParameters: transport.iceParameters,
        iceCandidates: transport.iceCandidates,
        dtlsParameters: transport.dtlsParameters,
      });
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("connectTransport", async ({ roomId, transportId, dtlsParameters }, callback) => {
    try {
      const room = rooms.get(roomId);
      if (!room) return callback({ error: "Room not found" });

      const transport = room.getTransport(socket.id, transportId);
      if (!transport) return callback({ error: "Transport not found" });

      await transport.connect({ dtlsParameters });
      callback({});
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("produce", async ({ roomId, transportId, kind, rtpParameters }, callback) => {
    try {
      const room = rooms.get(roomId);
      if (!room) return callback({ error: "Room not found" });

      const producer = await room.produce(socket.id, transportId, kind, rtpParameters);

      // Notify other peers about new producer
      socket.to(roomId).emit("newProducer", {
        producerId: producer.id,
        peerId: socket.id,
        kind,
      });

      callback({ id: producer.id });
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("consume", async ({ roomId, producerId, transportId, rtpCapabilities, producerPeerId }, callback) => {
    try {
      const room = rooms.get(roomId);
      if (!room) return callback({ error: "Room not found" });

      const consumer = await room.consume(
        socket.id, producerPeerId, producerId, transportId, rtpCapabilities
      );

      callback({
        id: consumer.id,
        producerId,
        kind: consumer.kind,
        rtpParameters: consumer.rtpParameters,
      });
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("resumeConsumer", async ({ roomId, consumerId }, callback) => {
    try {
      const room = rooms.get(roomId);
      const peer = room?.getPeer(socket.id);
      const consumer = peer?.consumers.get(consumerId);
      await consumer?.resume();
      callback({});
    } catch (e: any) {
      callback({ error: e.message });
    }
  });

  socket.on("getProducers", ({ roomId }, callback) => {
    const room = rooms.get(roomId);
    if (!room) return callback([]);
    const producers = room.getProducers(socket.id).map(({ peerId, producer }) => ({
      producerId: producer.id,
      peerId,
      kind: producer.kind,
    }));
    callback(producers);
  });

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: ${socket.id}`);
    if (currentRoomId) {
      const room = rooms.get(currentRoomId);
      if (room) {
        room.removePeer(socket.id);
        socket.to(currentRoomId).emit("peerLeft", { peerId: socket.id });
        if (room.isEmpty()) {
          room.close();
          rooms.delete(currentRoomId);
          console.log(`Room removed: ${currentRoomId}`);
        }
      }
    }
  });
});

async function main() {
  await createWorkers();

  httpServer.listen(config.server.port, () => {
    console.log(`Kambar Media Server running on port ${config.server.port}`);
  });
}

main().catch(console.error);
