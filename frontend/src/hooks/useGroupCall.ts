import { useCallback, useEffect } from "react";
import { useGroupCallStore, type GCallParticipant, type GroupCallSnapshot } from "@/store/groupCallStore";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import type { WSEvent } from "@/types/ws";
import { toast } from "sonner";
import {
  playCallConnectedSound,
  playCallEndedSound,
  startCallRinging,
  stopCallRinging,
} from "@/utils/callSounds";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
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

interface PeerState {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  pendingCandidates: RTCIceCandidateInit[];
}

const peers = new Map<string, PeerState>();
let groupLocalStream: MediaStream | null = null;

function toMillis(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function getGroupName(groupId: string, fallback = "Группа"): string {
  const state = useChatStore.getState();
  return state.groups.find((group) => group.id === groupId)?.name ?? fallback;
}

function toSnapshot(payload: Record<string, unknown>): GroupCallSnapshot {
  const groupId = (payload.group_id as string) || "";
  const groupName = (payload.group_name as string)
    || useGroupCallStore.getState().groupName
    || getGroupName(groupId);
  return {
    groupId,
    groupName,
    participants: ((payload.participants as GCallParticipant[] | undefined) ?? []).map((participant) => ({
      userId: participant.userId,
      username: participant.username,
      avatarUrl: participant.avatarUrl,
      stream: participant.stream,
    })),
    startedAt: toMillis(payload.started_at),
    initiatorId: payload.initiator_id as string | undefined,
    initiatorName: payload.initiator_name as string | undefined,
    callerName: (payload.caller_name as string | undefined) ?? (payload.initiator_name as string | undefined),
    callerAvatar: payload.caller_avatar as string | undefined,
  };
}

function createAudioEl(): HTMLAudioElement {
  const el = document.createElement("audio");
  el.autoplay = true;
  el.setAttribute("playsinline", "true");
  el.style.display = "none";
  document.body.appendChild(el);
  return el;
}

function removePeer(userId: string) {
  const state = peers.get(userId);
  if (state) {
    state.pc.close();
    state.audioEl.srcObject = null;
    state.audioEl.remove();
    peers.delete(userId);
  }
  useGroupCallStore.getState().removeParticipant(userId);
}

function closeAllPeers() {
  for (const [userId] of peers) removePeer(userId);
  peers.clear();
}

async function getAudioStream(): Promise<MediaStream> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("insecure-context");
  }
  return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
}

function createPeerConnection(
  peerId: string,
  send: (data: object) => void,
  targetUserId: string,
): PeerState {
  const audioEl = createAudioEl();
  const pc = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    iceTransportPolicy: "relay",
  });

  pc.onicecandidate = ({ candidate }) => {
    if (!candidate) return;
    send({
      type: "gcall.ice",
      payload: {
        _type: "gcall.ice",
        target_user_id: targetUserId,
        candidate: candidate.toJSON(),
      },
    });
  };

  pc.ontrack = (event) => {
    const stream = event.streams[0] ?? new MediaStream([event.track]);
    audioEl.srcObject = stream;
    audioEl.play().catch((err) => console.warn("[GCALL] audio.play() rejected:", err));
    useGroupCallStore.getState().setParticipantStream(peerId, stream);
  };

  const peerState: PeerState = { pc, audioEl, pendingCandidates: [] };
  peers.set(peerId, peerState);
  return peerState;
}

export function useGroupCallEvents() {
  const { addListener, send } = useWebSocket();

  useEffect(() => {
    const handler = (event: WSEvent) => {
      const type = event.type as string;
      if (type === "connected") {
        const activeGroupId = useChatStore.getState().activeGroupId;
        if (activeGroupId) {
          send({ type: "gcall.state", payload: { group_id: activeGroupId } });
        }
        return;
      }
      if (!type.startsWith("gcall.")) return;
      handleGcallEvent(event, send).catch(console.error);
    };

    const unsub = addListener(handler);
    return () => {
      unsub();
    };
  }, [addListener, send]);
}

export function useGroupCallPresence(groupId: string | null) {
  const { send, addListener } = useWebSocket();

  useEffect(() => {
    if (!groupId) return;
    send({ type: "gcall.state", payload: { group_id: groupId } });
  }, [groupId, send]);

  useEffect(() => {
    if (!groupId) return;
    const handler = (event: WSEvent) => {
      if (event.type !== "connected") return;
      send({ type: "gcall.state", payload: { group_id: groupId } });
    };
    const unsub = addListener(handler);
    return () => {
      unsub();
    };
  }, [addListener, groupId, send]);
}

async function handleGcallEvent(event: WSEvent, send: (data: object) => void) {
  const type = event.type as string;
  const payload = (event.payload ?? {}) as Record<string, unknown>;
  const store = useGroupCallStore.getState();

  switch (type) {
    case "gcall.joined": {
      const snapshot = toSnapshot(payload);

      for (const participant of snapshot.participants) {
        if (!participant.userId) continue;
        const { pc } = createPeerConnection(participant.userId, send, participant.userId);
        if (groupLocalStream) {
          groupLocalStream.getTracks().forEach((track) => pc.addTrack(track, groupLocalStream!));
        }
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        send({
          type: "gcall.offer",
          payload: {
            _type: "gcall.offer",
            target_user_id: participant.userId,
            sdp: offer,
          },
        });
      }

      const groupName = snapshot.groupName || store.activeRoomLabel || store.groupName;
      playCallConnectedSound();
      store.setActive(snapshot.groupId, groupName, snapshot.participants, snapshot.startedAt);
      store.upsertOngoingCall({ ...snapshot, groupName });
      store.dismissIncoming();
      break;
    }

    case "gcall.peer_joined": {
      const userId = payload.user_id as string;
      if (!userId) break;
      const participant: GCallParticipant = {
        userId,
        username: (payload.username as string) || "Unknown",
        avatarUrl: payload.avatar_url as string | undefined,
      };
      store.addParticipant(participant);
      if (store.groupId) {
        store.upsertOngoingCall({
          ...(store.ongoingCallsByGroup[store.groupId] ?? {
            groupId: store.groupId,
            groupName: store.groupName,
            participants: [],
          }),
          participants: [...store.participants, participant],
        });
      }
      break;
    }

    case "gcall.offer": {
      const fromId = payload.from_user_id as string;
      const sdp = payload.sdp as RTCSessionDescriptionInit;
      if (!fromId || !sdp) break;

      let peerState = peers.get(fromId);
      if (!peerState) {
        peerState = createPeerConnection(fromId, send, fromId);
      }
      const { pc, pendingCandidates } = peerState;

      if (groupLocalStream) {
        groupLocalStream.getTracks().forEach((track) => {
          const senders = pc.getSenders();
          if (!senders.some((s) => s.track === track)) {
            pc.addTrack(track, groupLocalStream!);
          }
        });
      }

      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      for (const candidate of pendingCandidates) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore invalid remote candidates during race conditions.
        }
      }
      peerState.pendingCandidates = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({
        type: "gcall.answer",
        payload: { _type: "gcall.answer", target_user_id: fromId, sdp: answer },
      });
      break;
    }

    case "gcall.answer": {
      const fromId = payload.from_user_id as string;
      const sdp = payload.sdp as RTCSessionDescriptionInit;
      if (!fromId || !sdp) break;

      const peerState = peers.get(fromId);
      if (!peerState) break;

      const savedCandidates = [...peerState.pendingCandidates];
      await peerState.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      for (const candidate of savedCandidates) {
        try {
          await peerState.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore invalid remote candidates during race conditions.
        }
      }
      peerState.pendingCandidates = [];
      break;
    }

    case "gcall.ice": {
      const fromId = payload.from_user_id as string;
      const candidate = payload.candidate as RTCIceCandidateInit;
      if (!fromId || !candidate) break;

      const peerState = peers.get(fromId);
      if (peerState && peerState.pc.remoteDescription) {
        try {
          await peerState.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore invalid remote candidates during race conditions.
        }
      } else if (peerState) {
        peerState.pendingCandidates.push(candidate);
      }
      break;
    }

    case "gcall.peer_left": {
      const userId = payload.user_id as string;
      if (userId) removePeer(userId);
      break;
    }

    case "gcall.state": {
      const snapshot = toSnapshot(payload);
      if (!snapshot.groupId) break;
      if (snapshot.participants.length > 0) {
        if (store.groupId === snapshot.groupId || store.incomingCall?.groupId === snapshot.groupId) {
          stopCallRinging();
        }
        store.upsertOngoingCall(snapshot);
      } else {
        store.clearOngoingCall(snapshot.groupId);
      }
      if (store.groupId === snapshot.groupId) {
        if (snapshot.participants.length > 0) {
          store.setActive(
            snapshot.groupId,
            snapshot.groupName || store.groupName,
            snapshot.participants,
            snapshot.startedAt,
          );
        } else {
          playCallEndedSound();
          closeAllPeers();
          groupLocalStream = null;
          store.endCall();
        }
      }
      break;
    }

    case "gcall.ring": {
      const snapshot = toSnapshot(payload);
      if (store.groupId === snapshot.groupId) break;
      startCallRinging("incoming");
      store.upsertOngoingCall(snapshot);
      store.setIncomingCall(snapshot);
      break;
    }

    case "gcall.ended": {
      const groupId = payload.group_id as string;
      if (!groupId) break;
      store.clearOngoingCall(groupId);
      playCallEndedSound();
      if (store.groupId === groupId) {
        closeAllPeers();
        groupLocalStream = null;
        store.endCall();
      }
      break;
    }
  }
}

export function useGroupCall() {
  const { send } = useWebSocket();
  const { user } = useAuthStore();
  const store = useGroupCallStore();

  const requestGroupState = useCallback((groupId: string) => {
    send({ type: "gcall.state", payload: { group_id: groupId } });
  }, [send]);

  const joinGroupCall = useCallback(
    async (groupId: string, groupName: string) => {
      if (!user) return;
      if (useGroupCallStore.getState().groupId === groupId) return;

      if (useGroupCallStore.getState().groupId) {
        const activeGroupId = useGroupCallStore.getState().groupId;
        if (activeGroupId) {
          send({ type: "gcall.leave", payload: { group_id: activeGroupId } });
        }
        playCallEndedSound();
        closeAllPeers();
        groupLocalStream = null;
        useGroupCallStore.getState().endCall();
      }

      let stream: MediaStream;
      try {
        stream = await getAudioStream();
      } catch (err) {
        const name = (err as DOMException).name;
        if (!window.isSecureContext) {
          toast.error("Групповые звонки работают только по HTTPS");
        } else if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          toast.error("Доступ к микрофону заблокирован");
        } else {
          toast.error("Микрофон не найден или занят");
        }
        return;
      }

      groupLocalStream = stream;
      useGroupCallStore.getState().setLocalStream(stream);
      useGroupCallStore.getState().setActiveRoomLabel(groupName);
      startCallRinging("outgoing");

      send({
        type: "gcall.join",
        payload: {
          group_id: groupId,
          group_name: getGroupName(groupId, groupName),
          username: user.nickname || user.username,
          avatar_url: user.avatar_url,
        },
      });
    },
    [user, send],
  );

  const leaveGroupCall = useCallback(() => {
    const groupId = useGroupCallStore.getState().groupId;
    if (!groupId) return;

    send({ type: "gcall.leave", payload: { group_id: groupId } });
    playCallEndedSound();
    closeAllPeers();
    groupLocalStream = null;
    useGroupCallStore.getState().endCall();
    requestGroupState(groupId);
  }, [requestGroupState, send]);

  const startScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1920, max: 3840 }, height: { ideal: 1080, max: 2160 }, frameRate: { ideal: 15, max: 30 } },
        audio: false,
      });

      const screenTrack = stream.getVideoTracks()[0];
      
      const onEndedHandler = () => {
        stopScreenShare();
      };
      screenTrack.addEventListener("ended", onEndedHandler);

      if (!groupLocalStream) {
         groupLocalStream = new MediaStream();
         useGroupCallStore.getState().setLocalStream(groupLocalStream);
      }
      groupLocalStream.addTrack(screenTrack);
      useGroupCallStore.getState().setScreenSharing(true);

      for (const [peerId, peerState] of Array.from(peers.entries())) {
        try {
          const senders = peerState.pc.getSenders();
          if (!senders.find((s) => s.track === screenTrack)) {
            peerState.pc.addTrack(screenTrack, groupLocalStream);
          }
          const offer = await peerState.pc.createOffer();
          await peerState.pc.setLocalDescription(offer);
          send({
            type: "gcall.offer",
            payload: { _type: "gcall.offer", target_user_id: peerId, sdp: offer },
          });
        } catch (e) {
          console.error("Screen share renegotiation failed for peer", peerId, e);
        }
      }
    } catch (err) {
      if ((err as Error).name !== "NotAllowedError") {
        toast.error("Не удалось запустить демонстрацию экрана");
      }
    }
  }, [send]);

  const stopScreenShare = useCallback(async () => {
    if (!groupLocalStream) return;
    
    const screenTracks = groupLocalStream.getVideoTracks();
    screenTracks.forEach((track) => {
      track.stop();
      groupLocalStream!.removeTrack(track);
    });

    useGroupCallStore.getState().setScreenSharing(false);

    for (const [peerId, peerState] of Array.from(peers.entries())) {
      try {
        const senders = peerState.pc.getSenders();
        const videoSender = senders.find((s) => s.track?.kind === "video");
        if (videoSender) {
          peerState.pc.removeTrack(videoSender);
          const offer = await peerState.pc.createOffer();
          await peerState.pc.setLocalDescription(offer);
          send({
            type: "gcall.offer",
            payload: { _type: "gcall.offer", target_user_id: peerId, sdp: offer },
          });
        }
      } catch (e) {
        console.error("Stop screen share renegotiation failed for peer", peerId, e);
      }
    }
  }, [send]);

  return { joinGroupCall, leaveGroupCall, toggleMute: store.toggleMute, requestGroupState, startScreenShare, stopScreenShare };
}
