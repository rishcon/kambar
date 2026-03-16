import { create } from "zustand";
import type { VoiceParticipant } from "@/types/models";

interface VoiceState {
  activeRoomId: string | null;
  participants: VoiceParticipant[];
  isMuted: boolean;
  isDeafened: boolean;
  isScreenSharing: boolean;
  isVideoOn: boolean;
  localStream: MediaStream | null;
  peers: Record<string, RTCPeerConnection>;

  setActiveRoom: (roomId: string | null) => void;
  setParticipants: (participants: VoiceParticipant[]) => void;
  addParticipant: (participant: VoiceParticipant) => void;
  removeParticipant: (userId: string) => void;
  updateParticipant: (userId: string, updates: Partial<VoiceParticipant>) => void;
  setMuted: (muted: boolean) => void;
  setDeafened: (deafened: boolean) => void;
  setScreenSharing: (sharing: boolean) => void;
  setVideoOn: (on: boolean) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  addPeer: (userId: string, peer: RTCPeerConnection) => void;
  removePeer: (userId: string) => void;
  clearVoice: () => void;
}

export const useVoiceStore = create<VoiceState>((set) => ({
  activeRoomId: null,
  participants: [],
  isMuted: false,
  isDeafened: false,
  isScreenSharing: false,
  isVideoOn: false,
  localStream: null,
  peers: {},

  setActiveRoom: (roomId) => set({ activeRoomId: roomId }),
  setParticipants: (participants) => set({ participants }),

  addParticipant: (participant) =>
    set((s) => {
      if (s.participants.find((p) => p.user_id === participant.user_id)) return s;
      return { participants: [...s.participants, participant] };
    }),

  removeParticipant: (userId) =>
    set((s) => ({ participants: s.participants.filter((p) => p.user_id !== userId) })),

  updateParticipant: (userId, updates) =>
    set((s) => ({
      participants: s.participants.map((p) =>
        p.user_id === userId ? { ...p, ...updates } : p
      ),
    })),

  setMuted: (muted) => set({ isMuted: muted }),
  setDeafened: (deafened) => set({ isDeafened: deafened }),
  setScreenSharing: (sharing) => set({ isScreenSharing: sharing }),
  setVideoOn: (on) => set({ isVideoOn: on }),
  setLocalStream: (stream) => set({ localStream: stream }),

  addPeer: (userId, peer) =>
    set((s) => ({ peers: { ...s.peers, [userId]: peer } })),

  removePeer: (userId) =>
    set((s) => {
      const next = { ...s.peers };
      delete next[userId];
      return { peers: next };
    }),

  clearVoice: () =>
    set((s) => {
      s.localStream?.getTracks().forEach((t) => t.stop());
      Object.values(s.peers).forEach((p) => p.close());
      return {
        activeRoomId: null,
        participants: [],
        isMuted: false,
        isDeafened: false,
        isScreenSharing: false,
        isVideoOn: false,
        localStream: null,
        peers: {},
      };
    }),
}));
