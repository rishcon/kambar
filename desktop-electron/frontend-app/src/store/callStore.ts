import { create } from "zustand";

export type CallStatus = "idle" | "outgoing" | "incoming" | "active";
export type CallDirection = "incoming" | "outgoing" | null;
export type CallMode = "dm-outgoing" | "dm-incoming" | "dm-active" | null;

export interface CallPeer {
  userId: string;
  username: string;
  avatarUrl?: string;
}

interface CallState {
  status: CallStatus;
  mode: CallMode;
  direction: CallDirection;
  peer: CallPeer | null;
  participants: CallPeer[];
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  callStartedAt: number | null;
  lastEventAt: number | null;
  canReturnToChat: boolean;
  targetGroupId: string | null;
  shouldRenderInChat: boolean;
  showIncomingBanner: boolean;
  backgroundStatus: string;

  setOutgoing: (peer: CallPeer, targetGroupId?: string | null) => void;
  setIncoming: (peer: CallPeer, targetGroupId?: string | null) => void;
  setActive: () => void;
  setTargetGroupId: (targetGroupId: string | null) => void;
  setShouldRenderInChat: (shouldRenderInChat: boolean) => void;
  setShowIncomingBanner: (showIncomingBanner: boolean) => void;
  endCall: () => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setRemoteStream: (stream: MediaStream | null) => void;
  toggleMute: () => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  status: "idle",
  mode: null,
  direction: null,
  peer: null,
  participants: [],
  localStream: null,
  remoteStream: null,
  isMuted: false,
  callStartedAt: null,
  lastEventAt: null,
  canReturnToChat: false,
  targetGroupId: null,
  shouldRenderInChat: false,
  showIncomingBanner: false,
  backgroundStatus: "",

  setOutgoing: (peer, targetGroupId = null) =>
    set({
      status: "outgoing",
      mode: "dm-outgoing",
      direction: "outgoing",
      peer,
      participants: [peer],
      lastEventAt: Date.now(),
      canReturnToChat: true,
      targetGroupId,
      shouldRenderInChat: true,
      showIncomingBanner: false,
      backgroundStatus: "Исходящий звонок",
    }),

  setIncoming: (peer, targetGroupId = null) =>
    set({
      status: "incoming",
      mode: "dm-incoming",
      direction: "incoming",
      peer,
      participants: [peer],
      lastEventAt: Date.now(),
      canReturnToChat: true,
      targetGroupId,
      shouldRenderInChat: false,
      showIncomingBanner: true,
      backgroundStatus: "Входящий звонок",
    }),

  setActive: () =>
    set((state) => ({
      status: "active",
      mode: "dm-active",
      direction: state.direction,
      callStartedAt: state.callStartedAt ?? Date.now(),
      lastEventAt: Date.now(),
      canReturnToChat: true,
      showIncomingBanner: false,
      backgroundStatus: "Звонок активен",
    })),

  setTargetGroupId: (targetGroupId) => set({ targetGroupId }),
  setShouldRenderInChat: (shouldRenderInChat) => set({ shouldRenderInChat }),
  setShowIncomingBanner: (showIncomingBanner) => set({ showIncomingBanner }),

  endCall: () => {
    const { localStream } = get();
    localStream?.getTracks().forEach((track) => track.stop());
    set({
      status: "idle",
      mode: null,
      direction: null,
      peer: null,
      participants: [],
      localStream: null,
      remoteStream: null,
      isMuted: false,
      callStartedAt: null,
      lastEventAt: null,
      canReturnToChat: false,
      targetGroupId: null,
      shouldRenderInChat: false,
      showIncomingBanner: false,
      backgroundStatus: "",
    });
  },

  setLocalStream: (stream) => set({ localStream: stream }),
  setRemoteStream: (stream) => set({ remoteStream: stream }),

  toggleMute: () => {
    const { localStream, isMuted } = get();
    localStream?.getAudioTracks().forEach((track) => {
      track.enabled = isMuted;
    });
    set({
      isMuted: !isMuted,
      lastEventAt: Date.now(),
      backgroundStatus: isMuted ? "Микрофон включён" : "Микрофон выключен",
    });
  },
}));
