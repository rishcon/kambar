import * as mediasoup from "mediasoup";

export const config = {
  server: {
    port: parseInt(process.env.PORT || "3000"),
    secret: process.env.MEDIA_SERVER_SECRET || "media-server-secret",
  },

  mediasoup: {
    numWorkers: parseInt(process.env.MEDIASOUP_NUM_WORKERS || String(require("os").cpus().length)),

    workerSettings: {
      logLevel: "warn" as mediasoup.types.WorkerLogLevel,
      logTags: ["info", "ice", "dtls", "rtp", "srtp", "rtcp"] as mediasoup.types.WorkerLogTag[],
      rtcMinPort: 40000,
      rtcMaxPort: 40100,
    },

    routerOptions: {
      mediaCodecs: [
        {
          kind: "audio" as const,
          mimeType: "audio/opus",
          clockRate: 48000,
          channels: 2,
        },
        {
          kind: "video" as const,
          mimeType: "video/VP8",
          clockRate: 90000,
          parameters: { "x-google-start-bitrate": 1000 },
        },
        {
          kind: "video" as const,
          mimeType: "video/VP9",
          clockRate: 90000,
          parameters: {
            "profile-id": 2,
            "x-google-start-bitrate": 1000,
          },
        },
        {
          kind: "video" as const,
          mimeType: "video/h264",
          clockRate: 90000,
          parameters: {
            "packetization-mode": 1,
            "profile-level-id": "4d0032",
            "level-asymmetry-allowed": 1,
            "x-google-start-bitrate": 1000,
          },
        },
      ] as mediasoup.types.RtpCodecCapability[],
    },

    webRtcTransportOptions: {
      listenIps: [
        {
          ip: process.env.MEDIASOUP_LISTEN_IP || "0.0.0.0",
          announcedIp: process.env.MEDIASOUP_ANNOUNCED_IP || "127.0.0.1",
        },
      ],
      initialAvailableOutgoingBitrate: 1000000,
      minimumAvailableOutgoingBitrate: 600000,
      maxSctpMessageSize: 262144,
      maxIncomingBitrate: 1500000,
    },
  },
};
