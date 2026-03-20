import { create } from "zustand";

export interface GCallParticipant {
  userId: string;
  username: string;
  avatarUrl?: string;
  stream?: MediaStream;
}

export interface GroupCallSnapshot {
  groupId: string;
  groupName: string;
  participants: GCallParticipant[];
  startedAt?: number | null;
  initiatorId?: string;
  initiatorName?: string;
  callerName?: string;
  callerAvatar?: string;
}

interface GroupCallState {
  groupId: string | null;
  groupName: string;
  activeRoomLabel: string;
  activeChatGroupId: string | null;
  participants: GCallParticipant[];
  lastKnownParticipants: GCallParticipant[];
  localStream: MediaStream | null;
  isMuted: boolean;
  isRinging: boolean;
  isScreenSharing: boolean;
  showIncomingBanner: boolean;
  backgroundState: string;
  incomingCall: GroupCallSnapshot | null;
  ongoingCallsByGroup: Record<string, GroupCallSnapshot>;

  setActive: (groupId: string, groupName: string, participants: GCallParticipant[], startedAt?: number | null) => void;
  addParticipant: (p: GCallParticipant) => void;
  removeParticipant: (userId: string) => void;
  setParticipantStream: (userId: string, stream: MediaStream) => void;
  setLocalStream: (s: MediaStream | null) => void;
  setActiveRoomLabel: (label: string) => void;
  setActiveChatGroupId: (groupId: string | null) => void;
  setShowIncomingBanner: (show: boolean) => void;
  setScreenSharing: (sharing: boolean) => void;
  toggleMute: () => void;
  endCall: () => void;
  setIncomingCall: (call: GroupCallSnapshot | null) => void;
  dismissIncoming: () => void;
  upsertOngoingCall: (call: GroupCallSnapshot) => void;
  clearOngoingCall: (groupId: string) => void;
}

function mergeParticipants(current: GCallParticipant[], next: GCallParticipant[]): GCallParticipant[] {
  const streamByUserId = new Map(current.map((participant) => [participant.userId, participant.stream]));
  return next.map((participant) => ({
    ...participant,
    stream: participant.stream ?? streamByUserId.get(participant.userId),
  }));
}

export const useGroupCallStore = create<GroupCallState>((set, get) => ({
  groupId: null,
  groupName: "",
  activeRoomLabel: "",
  activeChatGroupId: null,
  participants: [],
  lastKnownParticipants: [],
  localStream: null,
  isMuted: false,
  isRinging: false,
  isScreenSharing: false,
  showIncomingBanner: false,
  backgroundState: "",
  incomingCall: null,
  ongoingCallsByGroup: {},

  setActive: (groupId, groupName, participants, startedAt = null) =>
    set((state) => {
      const mergedParticipants = mergeParticipants(state.participants, participants);
      const snapshot: GroupCallSnapshot = {
        groupId,
        groupName,
        participants: mergedParticipants,
        startedAt,
        initiatorName: state.ongoingCallsByGroup[groupId]?.initiatorName,
        initiatorId: state.ongoingCallsByGroup[groupId]?.initiatorId,
        callerName: state.ongoingCallsByGroup[groupId]?.callerName,
        callerAvatar: state.ongoingCallsByGroup[groupId]?.callerAvatar,
      };
      return {
        groupId,
        groupName,
        activeChatGroupId: groupId,
        participants: mergedParticipants,
        lastKnownParticipants: mergedParticipants,
        incomingCall: state.incomingCall?.groupId === groupId ? null : state.incomingCall,
        isRinging: false,
        showIncomingBanner: false,
        backgroundState: "Групповой звонок активен",
        ongoingCallsByGroup: {
          ...state.ongoingCallsByGroup,
          [groupId]: {
            ...(state.ongoingCallsByGroup[groupId] ?? {}),
            ...snapshot,
          },
        },
      };
    }),

  addParticipant: (participant) =>
    set((state) => {
      if (!state.groupId || state.participants.find((item) => item.userId === participant.userId)) {
        return state;
      }
      const participants = [...state.participants, participant];
      return {
        participants,
        lastKnownParticipants: participants,
        ongoingCallsByGroup: {
          ...state.ongoingCallsByGroup,
          [state.groupId]: {
            ...(state.ongoingCallsByGroup[state.groupId] ?? {
              groupId: state.groupId,
              groupName: state.groupName,
              participants: [],
            }),
            participants,
          },
        },
      };
    }),

  removeParticipant: (userId) =>
    set((state) => {
      const participants = state.participants.filter((participant) => participant.userId !== userId);
      if (!state.groupId) {
        return { participants, lastKnownParticipants: participants };
      }
      return {
        participants,
        lastKnownParticipants: participants,
        ongoingCallsByGroup: {
          ...state.ongoingCallsByGroup,
          [state.groupId]: {
            ...(state.ongoingCallsByGroup[state.groupId] ?? {
              groupId: state.groupId,
              groupName: state.groupName,
              participants: [],
            }),
            participants,
          },
        },
      };
    }),

  setParticipantStream: (userId, stream) =>
    set((state) => {
      const participants = state.participants.map((participant) =>
        participant.userId === userId ? { ...participant, stream } : participant,
      );
      const lastKnownParticipants = state.lastKnownParticipants.map((participant) =>
        participant.userId === userId ? { ...participant, stream } : participant,
      );
      if (!state.groupId) {
        return { participants, lastKnownParticipants };
      }
      return {
        participants,
        lastKnownParticipants,
        ongoingCallsByGroup: {
          ...state.ongoingCallsByGroup,
          [state.groupId]: {
            ...(state.ongoingCallsByGroup[state.groupId] ?? {
              groupId: state.groupId,
              groupName: state.groupName,
              participants: [],
            }),
            participants,
          },
        },
      };
    }),

  setLocalStream: (stream) => set({ localStream: stream }),
  setActiveRoomLabel: (label) => set({ activeRoomLabel: label }),
  setActiveChatGroupId: (groupId) => set({ activeChatGroupId: groupId }),
  setScreenSharing: (sharing) => set({ isScreenSharing: sharing }),
  setShowIncomingBanner: (showIncomingBanner) => set({ showIncomingBanner }),

  toggleMute: () => {
    const { localStream, isMuted } = get();
    localStream?.getAudioTracks().forEach((track) => {
      track.enabled = isMuted;
    });
    set({
      isMuted: !isMuted,
      backgroundState: isMuted ? "Микрофон включён" : "Микрофон выключен",
    });
  },

  endCall: () => {
    get().localStream?.getTracks().forEach((track) => track.stop());
    set({
      groupId: null,
      groupName: "",
      activeRoomLabel: "",
      activeChatGroupId: null,
      participants: [],
      localStream: null,
      isMuted: false,
      isRinging: false,
      isScreenSharing: false,
      showIncomingBanner: false,
      backgroundState: "",
    });
  },

  setIncomingCall: (call) => set({
    incomingCall: call,
    isRinging: !!call,
    showIncomingBanner: !!call,
    backgroundState: call ? "Входящий групповой звонок" : "",
  }),

  dismissIncoming: () => set({ incomingCall: null, isRinging: false, showIncomingBanner: false }),

  upsertOngoingCall: (call) =>
    set((state) => ({
      ongoingCallsByGroup: {
        ...state.ongoingCallsByGroup,
        [call.groupId]: {
          ...(state.ongoingCallsByGroup[call.groupId] ?? {}),
          ...call,
          participants: mergeParticipants(
            state.ongoingCallsByGroup[call.groupId]?.participants ?? [],
            call.participants,
          ),
        },
      },
    })),

  clearOngoingCall: (groupId) =>
    set((state) => {
      const next = { ...state.ongoingCallsByGroup };
      delete next[groupId];
      return {
        ongoingCallsByGroup: next,
        incomingCall: state.incomingCall?.groupId === groupId ? null : state.incomingCall,
        isRinging: state.incomingCall?.groupId === groupId ? false : state.isRinging,
        showIncomingBanner: state.incomingCall?.groupId === groupId ? false : state.showIncomingBanner,
      };
    }),
}));
