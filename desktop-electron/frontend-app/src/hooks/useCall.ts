import { useCallback, useEffect } from "react";
import { useCallStore } from "@/store/callStore";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAuthStore } from "@/store/authStore";
import type { CallPeer } from "@/store/callStore";
import type { WSEvent } from "@/types/ws";
import { toast } from "sonner";
import { groupsApi } from "@/api/groups";
import { useChatStore } from "@/store/chatStore";
import {
  playCallConnectedSound,
  playCallEndedSound,
  startCallRinging,
  stopCallRinging,
} from "@/utils/callSounds";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  {
    urls: "turn:185.129.48.238:3478",
    username: "kambar",
    credential: "kambar_turn_secret",
  },
  {
    urls: "turn:185.129.48.238:3478?transport=tcp",
    username: "kambar",
    credential: "kambar_turn_secret",
  },
];

// ── Module-level singletons (shared across all hook instances) ──
let pc: RTCPeerConnection | null = null;
let pendingOffer: RTCSessionDescriptionInit | null = null;
// ICE candidates that arrived before PC was created (buffered until acceptIncoming)
let pendingCandidates: RTCIceCandidateInit[] = [];

// Persistent audio element for remote playback (survives re-renders)
let remoteAudio: HTMLAudioElement | null = null;
function getRemoteAudio(): HTMLAudioElement {
  if (!remoteAudio) {
    remoteAudio = document.createElement("audio");
    remoteAudio.autoplay = true;
    remoteAudio.setAttribute("playsinline", "true");
    // keep it hidden but in the DOM so audio context works
    remoteAudio.style.display = "none";
    document.body.appendChild(remoteAudio);
  }
  return remoteAudio;
}

async function getAudioStream(): Promise<MediaStream> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("insecure-context");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  } catch (err) {
    const name = (err as DOMException).name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      throw new Error("permission-denied");
    }
    throw err;
  }
}

function wireRemoteStream(stream: MediaStream) {
  console.log("[CALL] wireRemoteStream, tracks:", stream.getAudioTracks().length);
  useCallStore.getState().setRemoteStream(stream);
  const audio = getRemoteAudio();
  audio.srcObject = stream;
  audio.play().catch((e) => console.warn("[CALL] audio.play() rejected:", e));
}

function createPC(setRemoteStream: (s: MediaStream | null) => void): RTCPeerConnection {
  pc?.close();
  pc = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    iceTransportPolicy: "relay",   // force TURN relay — NAT traversal via direct/srflx fails
  });
  pendingCandidates = [];

  pc.ontrack = (e) => {
    console.log("[CALL] ontrack fired, streams:", e.streams.length, "track:", e.track.kind);
    const stream = e.streams[0] ?? new MediaStream([e.track]);
    wireRemoteStream(stream);
  };

  pc.onicegatheringstatechange = () => {
    console.log("[CALL] iceGatheringState:", pc?.iceGatheringState);
  };

  pc.oniceconnectionstatechange = () => {
    console.log("[CALL] iceConnectionState:", pc?.iceConnectionState);
    if (pc?.iceConnectionState === "failed") {
      console.error("[CALL] ICE connection failed — likely NAT/firewall issue");
      toast.error("Не удалось установить соединение (ICE failed). Проверьте сеть.");
    }
  };

  pc.onconnectionstatechange = () => {
    console.log("[CALL] connectionState:", pc?.connectionState);
  };

  return pc;
}

const dmGroupCache = new Map<string, string>();

async function resolveDmGroupId(peerUserId: string): Promise<string | null> {
  if (dmGroupCache.has(peerUserId)) return dmGroupCache.get(peerUserId) ?? null;

  const { groups, dmGroups } = useChatStore.getState();
  const candidates = [...groups, ...dmGroups].filter((group) => group.is_dm);
  for (const group of candidates) {
    try {
      const members = await groupsApi.getMembers(group.id);
      if (members.some((member) => member.user_id === peerUserId)) {
        dmGroupCache.set(peerUserId, group.id);
        return group.id;
      }
    } catch {
      // Ignore lookup errors and keep searching.
    }
  }

  try {
    const dmGroup = await groupsApi.startConversation(peerUserId);
    dmGroupCache.set(peerUserId, dmGroup.id);
    return dmGroup.id;
  } catch {
    return null;
  }
}


// ────────────────────────────────────────────────────────────────
// useCallEvents — call ONCE in ProtectedLayout.
// Registers the single WS listener for all incoming call events.
// ────────────────────────────────────────────────────────────────
export function useCallEvents() {
  const { addListener } = useWebSocket();

  useEffect(() => {
    const handler = async (event: WSEvent) => {
      const p = (event.payload ?? {}) as Record<string, unknown> & {
        from_user_id?: string;
        caller_username?: string;
        caller_avatar?: string;
        sdp?: RTCSessionDescriptionInit;
        candidate?: RTCIceCandidateInit;
      };

      if ((event.type as string).startsWith("call.")) {
        console.log("[CALL] WS event:", event.type, "pc?", !!pc, "remoteDesc?", !!pc?.remoteDescription);
      }

      switch (event.type as string) {
        case "call.invite": {
          console.log("[CALL] Incoming call from", p.from_user_id, p.caller_username);
          const peer = {
            userId: p.from_user_id!,
            username: (p.caller_username as string) || "Unknown",
            avatarUrl: p.caller_avatar as string | undefined,
          };
          useCallStore.getState().setIncoming(peer);
          startCallRinging("incoming");
          resolveDmGroupId(peer.userId)
            .then((groupId) => {
              if (!groupId) return;
              const state = useCallStore.getState();
              if (state.peer?.userId !== peer.userId) return;
              state.setTargetGroupId(groupId);
            })
            .catch(() => {});
          break;
        }

        case "call.offer": {
          console.log("[CALL] Received offer SDP, type:", p.sdp?.type);
          pendingOffer = p.sdp!;
          break;
        }

        case "call.accept": {
          console.log("[CALL] Received accept/answer SDP, type:", p.sdp?.type);
          if (pc && p.sdp) {
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
              console.log("[CALL] Remote description (answer) set, draining", pendingCandidates.length, "buffered ICE candidates");
              for (const candidate of pendingCandidates) {
                try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
              }
              pendingCandidates = [];
            } catch (err) {
              console.error("[CALL] Failed to set remote description:", err);
            }
          }
          playCallConnectedSound();
          useCallStore.getState().setActive();
          break;
        }

        case "call.ice": {
          if (pc && p.candidate && pc.remoteDescription) {
            try { await pc.addIceCandidate(new RTCIceCandidate(p.candidate)); } catch {}
          } else if (p.candidate) {
            pendingCandidates.push(p.candidate as RTCIceCandidateInit);
            console.log("[CALL] Buffered ICE candidate (total:", pendingCandidates.length, ")");
          }
          break;
        }

        case "call.reject":
        case "call.end":
        case "call.busy": {
          console.log("[CALL] Call ended/rejected:", event.type);
          playCallEndedSound();
          pc?.close();
          pc = null;
          pendingOffer = null;
          pendingCandidates = [];
          if (useCallStore.getState().status !== "idle") {
            useCallStore.getState().endCall();
          }
          // Clean up remote audio
          if (remoteAudio) {
            remoteAudio.srcObject = null;
          }
          break;
        }
      }
    };

    const unsub = addListener((event) => { handler(event); });
    return () => { unsub(); };
  }, [addListener]);
}

// ────────────────────────────────────────────────────────────────
// useCall — returns action functions only.
// No useEffect / no side effects. Safe to call in any component.
// ────────────────────────────────────────────────────────────────
export function useCall() {
  const { send } = useWebSocket();
  const { user } = useAuthStore();
  const { setOutgoing, setActive, endCall, setLocalStream, setRemoteStream } = useCallStore();

  const relay = useCallback(
    (type: string, targetUserId: string, extra: Record<string, unknown> = {}) => {
      send({ type, payload: { _type: type, target_user_id: targetUserId, ...extra } });
    },
    [send],
  );

  // ── Initiate outgoing call ────────────────────────────────────
  const startCall = useCallback(
    async (peer: CallPeer, targetGroupId?: string | null) => {
      if (!user) return;
      setOutgoing(peer, targetGroupId ?? null);
      startCallRinging("outgoing");

      let stream: MediaStream;
      try {
        stream = await getAudioStream();
      } catch (err) {
        endCall();
        const msg = (err as Error).message;
        if (msg === "insecure-context") {
          toast.error("Звонки работают только по HTTPS. Откройте приложение через https://");
        } else if (msg === "permission-denied") {
          toast.error("Доступ к микрофону заблокирован. Разрешите его в настройках браузера (значок замка в адресной строке)");
        } else {
          toast.error("Микрофон не найден или занят другим приложением");
        }
        return;
      }
      setLocalStream(stream);

      const conn = createPC(setRemoteStream);
      stream.getTracks().forEach((t) => conn.addTrack(t, stream));

      conn.onicecandidate = ({ candidate }) => {
        if (candidate) {
          console.log("[CALL] Local ICE candidate:", candidate.type, candidate.protocol, candidate.address);
          send({
            type: "call.ice",
            payload: { _type: "call.ice", target_user_id: peer.userId, candidate: candidate.toJSON() },
          });
        } else {
          console.log("[CALL] ICE gathering complete (caller)");
        }
      };

      const offer = await conn.createOffer();
      await conn.setLocalDescription(offer);
      console.log("[CALL] Offer created & local desc set");

      send({
        type: "call.invite",
        payload: {
          _type: "call.invite",
          target_user_id: peer.userId,
          caller_id: user.id,
          caller_username: user.nickname || user.username,
          caller_avatar: user.avatar_url,
        },
      });
      send({ type: "call.offer", payload: { _type: "call.offer", target_user_id: peer.userId, sdp: offer } });
    },
    [user, setOutgoing, setLocalStream, setRemoteStream, endCall, send],
  );

  // ── Accept incoming call ──────────────────────────────────────
  const acceptIncoming = useCallback(async () => {
    const peer = useCallStore.getState().peer;
    if (!peer || !pendingOffer) return;

    let stream: MediaStream;
    try {
      stream = await getAudioStream();
    } catch (err) {
      endCall();
      const msg = (err as Error).message;
      if (msg === "insecure-context") {
        toast.error("Звонки работают только по HTTPS. Откройте приложение через https://");
      } else if (msg === "permission-denied") {
        toast.error("Доступ к микрофону заблокирован. Разрешите его в настройках браузера (значок замка в адресной строке)");
      } else {
        toast.error("Микрофон не найден или занят другим приложением");
      }
      return;
    }
    setLocalStream(stream);

    // Save buffered candidates BEFORE createPC wipes them
    const savedCandidates = [...pendingCandidates];

    const conn = createPC(setRemoteStream);
    stream.getTracks().forEach((t) => conn.addTrack(t, stream));

    conn.onicecandidate = ({ candidate }) => {
      if (candidate) {
        console.log("[CALL] Local ICE candidate:", candidate.type, candidate.protocol, candidate.address);
        send({
          type: "call.ice",
          payload: { _type: "call.ice", target_user_id: peer.userId, candidate: candidate.toJSON() },
        });
      } else {
        console.log("[CALL] ICE gathering complete (callee)");
      }
    };

    console.log("[CALL] acceptIncoming: setting remote desc (offer)");
    await conn.setRemoteDescription(new RTCSessionDescription(pendingOffer));

    // Apply ICE candidates that arrived before accept
    console.log("[CALL] Draining", savedCandidates.length, "saved ICE candidates (callee side)");
    for (const candidate of savedCandidates) {
      try { await conn.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
    }

    const answer = await conn.createAnswer();
    await conn.setLocalDescription(answer);
    console.log("[CALL] Answer created & local desc set, sending call.accept");

      send({ type: "call.accept", payload: { _type: "call.accept", target_user_id: peer.userId, sdp: answer } });
      useCallStore.getState().setShowIncomingBanner(false);
      useCallStore.getState().setShouldRenderInChat(true);
      playCallConnectedSound();
      setActive();
      pendingOffer = null;
  }, [setLocalStream, setRemoteStream, setActive, endCall, send]);

  // ── Reject / Hang up ─────────────────────────────────────────
  const rejectCall = useCallback(() => {
    const peer = useCallStore.getState().peer;
    if (peer) relay("call.reject", peer.userId);
    playCallEndedSound();
    pc?.close(); pc = null; pendingOffer = null; pendingCandidates = [];
    if (remoteAudio) remoteAudio.srcObject = null;
    endCall();
  }, [relay, endCall]);

  const hangUp = useCallback(() => {
    const peer = useCallStore.getState().peer;
    if (peer) relay("call.end", peer.userId);
    playCallEndedSound();
    pc?.close(); pc = null; pendingOffer = null; pendingCandidates = [];
    if (remoteAudio) remoteAudio.srcObject = null;
    endCall();
  }, [relay, endCall]);

  return { startCall, acceptIncoming, rejectCall, hangUp };
}
