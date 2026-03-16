import * as mediasoup from "mediasoup";

interface Peer {
  id: string;
  userId: string;
  transports: Map<string, mediasoup.types.WebRtcTransport>;
  producers: Map<string, mediasoup.types.Producer>;
  consumers: Map<string, mediasoup.types.Consumer>;
}

export class Room {
  private readonly roomId: string;
  private readonly router: mediasoup.types.Router;
  private readonly peers: Map<string, Peer> = new Map();

  constructor(roomId: string, router: mediasoup.types.Router) {
    this.roomId = roomId;
    this.router = router;
  }

  getRtpCapabilities(): mediasoup.types.RtpCapabilities {
    return this.router.rtpCapabilities;
  }

  async createWebRtcTransport(
    peerId: string,
    options: mediasoup.types.WebRtcTransportOptions
  ): Promise<mediasoup.types.WebRtcTransport> {
    const transport = await this.router.createWebRtcTransport(options);

    const peer = this.peers.get(peerId);
    if (peer) {
      peer.transports.set(transport.id, transport);
    }

    transport.on("dtlsstatechange", (dtlsState) => {
      if (dtlsState === "closed") {
        transport.close();
      }
    });

    return transport;
  }

  addPeer(socketId: string, userId: string): void {
    this.peers.set(socketId, {
      id: socketId,
      userId,
      transports: new Map(),
      producers: new Map(),
      consumers: new Map(),
    });
  }

  removePeer(socketId: string): void {
    const peer = this.peers.get(socketId);
    if (!peer) return;

    peer.transports.forEach((t) => t.close());
    peer.producers.forEach((p) => p.close());
    peer.consumers.forEach((c) => c.close());
    this.peers.delete(socketId);
  }

  getPeer(socketId: string): Peer | undefined {
    return this.peers.get(socketId);
  }

  getTransport(peerId: string, transportId: string) {
    return this.peers.get(peerId)?.transports.get(transportId);
  }

  async produce(
    peerId: string,
    transportId: string,
    kind: mediasoup.types.MediaKind,
    rtpParameters: mediasoup.types.RtpParameters
  ): Promise<mediasoup.types.Producer> {
    const peer = this.peers.get(peerId);
    if (!peer) throw new Error("Peer not found");

    const transport = peer.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");

    const producer = await transport.produce({ kind, rtpParameters });
    peer.producers.set(producer.id, producer);

    producer.on("transportclose", () => {
      producer.close();
      peer.producers.delete(producer.id);
    });

    return producer;
  }

  async consume(
    consumerPeerId: string,
    producerPeerId: string,
    producerId: string,
    transportId: string,
    rtpCapabilities: mediasoup.types.RtpCapabilities
  ): Promise<mediasoup.types.Consumer> {
    const consumerPeer = this.peers.get(consumerPeerId);
    if (!consumerPeer) throw new Error("Consumer peer not found");

    const transport = consumerPeer.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");

    if (!this.router.canConsume({ producerId, rtpCapabilities })) {
      throw new Error("Cannot consume producer");
    }

    const consumer = await transport.consume({
      producerId,
      rtpCapabilities,
      paused: true,
    });

    consumerPeer.consumers.set(consumer.id, consumer);

    consumer.on("transportclose", () => consumer.close());
    consumer.on("producerclose", () => consumer.close());

    return consumer;
  }

  getProducers(excludePeerId?: string): Array<{ peerId: string; producer: mediasoup.types.Producer }> {
    const result: Array<{ peerId: string; producer: mediasoup.types.Producer }> = [];
    this.peers.forEach((peer, peerId) => {
      if (peerId === excludePeerId) return;
      peer.producers.forEach((producer) => {
        result.push({ peerId, producer });
      });
    });
    return result;
  }

  getPeerCount(): number {
    return this.peers.size;
  }

  isEmpty(): boolean {
    return this.peers.size === 0;
  }

  close(): void {
    this.peers.forEach((peer) => {
      peer.transports.forEach((t) => t.close());
    });
    this.peers.clear();
    this.router.close();
  }
}
