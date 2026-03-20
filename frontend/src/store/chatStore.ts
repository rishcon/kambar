import { create } from "zustand";
import type { Message, Group, Room } from "@/types/models";

interface TypingUser {
  userId: string;
  username: string;
  roomId: string;
  timestamp: number;
}

interface ChatState {
  // Navigation
  navTab: "groups" | "dms" | "discover";
  activeGroupId: string | null;
  activeRoomId: string | null;

  // Data
  groups: Group[];
  dmGroups: Group[];  // DM groups for badge calculation
  rooms: Record<string, Room[]>;  // groupId -> rooms
  messages: Record<string, Message[]>;  // roomId -> messages
  hasMore: Record<string, boolean>;
  nextCursor: Record<string, string | null>;

  // Typing
  typingUsers: TypingUser[];

  // Online presence: user_id -> status string
  userStatuses: Record<string, string>;

  // Unread tracking (groupId → count)
  unreadCounts: Record<string, number>;
  mentionCounts: Record<string, number>;

  // Actions
  setNavTab: (tab: "groups" | "dms" | "discover") => void;
  setActiveGroup: (groupId: string | null) => void;
  setActiveRoom: (roomId: string | null) => void;
  setGroups: (groups: Group[]) => void;
  setDmGroups: (dms: Group[]) => void;
  addGroup: (group: Group) => void;
  updateGroup: (group: Group) => void;
  removeGroup: (groupId: string) => void;
  setRooms: (groupId: string, rooms: Room[]) => void;
  addRoom: (groupId: string, room: Room) => void;
  removeRoom: (groupId: string, roomId: string) => void;
  setMessages: (roomId: string, messages: Message[], hasMore: boolean, nextCursor: string | null) => void;
  prependMessages: (roomId: string, messages: Message[], hasMore: boolean, nextCursor: string | null) => void;
  addMessage: (message: Message) => void;
  updateMessage: (message: Message) => void;
  deleteMessage: (messageId: string, roomId: string) => void;
  setTyping: (userId: string, username: string, roomId: string, isTyping: boolean) => void;
  setUserStatus: (userId: string, status: string) => void;
  updateMessageReaction: (messageId: string, roomId: string, emoji: string, userId: string, add: boolean) => void;
  updatePollVote: (roomId: string, pollId: string, optionId: string | null, previousOptionId: string | null, userId: string, user?: { id: string; username: string; nickname: string; avatar_url: string | null }) => void;
  incrementUnread: (groupId: string) => void;
  incrementMention: (groupId: string) => void;
  clearUnread: (groupId: string) => void;
  clearMention: (groupId: string) => void;
  setUnreadCounts: (counts: Record<string, number>) => void;

  // Mobile sidebar
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  desktopPanelOpen: boolean;
  setDesktopPanelOpen: (open: boolean) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  navTab: "groups",
  activeGroupId: null,
  activeRoomId: null,
  groups: [],
  dmGroups: [],
  rooms: {},
  messages: {},
  hasMore: {},
  nextCursor: {},
  typingUsers: [],
  userStatuses: {},
  unreadCounts: {},
  mentionCounts: {},
  mobileSidebarOpen: false,
  desktopPanelOpen: true,

  setNavTab: (tab) => set({ navTab: tab }),
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  setDesktopPanelOpen: (open) => set({ desktopPanelOpen: open }),
  setActiveGroup: (groupId) => set({ activeGroupId: groupId }),
  setActiveRoom: (roomId) => set({ activeRoomId: roomId }),

  setGroups: (groups) => set({ groups }),
  setDmGroups: (dmGroups) => set({ dmGroups }),
  addGroup: (group) => set((s) => ({ groups: [...s.groups, group] })),
  updateGroup: (group) => set((s) => ({ groups: s.groups.map((g) => (g.id === group.id ? group : g)) })),
  removeGroup: (groupId) => set((s) => ({ groups: s.groups.filter((g) => g.id !== groupId) })),

  setRooms: (groupId, rooms) => set((s) => ({ rooms: { ...s.rooms, [groupId]: rooms } })),
  addRoom: (groupId, room) =>
    set((s) => ({ rooms: { ...s.rooms, [groupId]: [...(s.rooms[groupId] || []), room] } })),
  removeRoom: (groupId, roomId) =>
    set((s) => ({
      rooms: { ...s.rooms, [groupId]: (s.rooms[groupId] || []).filter((r) => r.id !== roomId) },
    })),

  setMessages: (roomId, messages, hasMore, nextCursor) =>
    set((s) => ({
      messages: { ...s.messages, [roomId]: messages },
      hasMore: { ...s.hasMore, [roomId]: hasMore },
      nextCursor: { ...s.nextCursor, [roomId]: nextCursor },
    })),

  prependMessages: (roomId, messages, hasMore, nextCursor) =>
    set((s) => ({
      messages: { ...s.messages, [roomId]: [...messages, ...(s.messages[roomId] || [])] },
      hasMore: { ...s.hasMore, [roomId]: hasMore },
      nextCursor: { ...s.nextCursor, [roomId]: nextCursor },
    })),

  addMessage: (message) =>
    set((s) => {
      const existing = s.messages[message.room_id] || [];
      // Deduplicate
      if (existing.find((m) => m.id === message.id)) return s;
      return { messages: { ...s.messages, [message.room_id]: [...existing, message] } };
    }),

  updateMessage: (message) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [message.room_id]: (s.messages[message.room_id] || []).map((m) =>
          m.id === message.id ? message : m
        ),
      },
    })),

  deleteMessage: (messageId, roomId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [roomId]: (s.messages[roomId] || []).map((m) =>
          m.id === messageId ? { ...m, is_deleted: true, content: null } : m
        ),
      },
    })),

  setTyping: (userId, username, roomId, isTyping) =>
    set((s) => {
      const filtered = s.typingUsers.filter(
        (t) => !(t.userId === userId && t.roomId === roomId)
      );
      if (!isTyping) return { typingUsers: filtered };
      return {
        typingUsers: [...filtered, { userId, username, roomId, timestamp: Date.now() }],
      };
    }),

  setUserStatus: (userId, status) =>
    set((s) => ({ userStatuses: { ...s.userStatuses, [userId]: status } })),

  updateMessageReaction: (messageId, roomId, emoji, userId, add) =>
    set((s) => {
      const msgs = s.messages[roomId] || [];
      const updated = msgs.map((m) => {
        if (m.id !== messageId) return m;
        const reactions = [...m.reactions];
        const idx = reactions.findIndex((r) => r.emoji === emoji);
        if (add) {
          if (idx === -1) {
            reactions.push({ emoji, count: 1, user_reacted: userId === useAuthStore?.getState?.()?.user?.id });
          } else {
            reactions[idx] = { ...reactions[idx], count: reactions[idx].count + 1 };
          }
        } else if (idx !== -1) {
          const newCount = reactions[idx].count - 1;
          if (newCount <= 0) reactions.splice(idx, 1);
          else reactions[idx] = { ...reactions[idx], count: newCount };
        }
        return { ...m, reactions };
      });
      return { messages: { ...s.messages, [roomId]: updated } };
    }),
  updatePollVote: (roomId, pollId, optionId, previousOptionId, userId, user) =>
    set((s) => {
      const msgs = s.messages[roomId];
      if (!msgs) return s;

      const currentUserId = useAuthStore?.getState?.()?.user?.id;
      const isCurrentUser = userId === currentUserId;
      let hasChanges = false;

      const updated = msgs.map((m) => {
        if (!m.poll || m.poll.id !== pollId) return m;
        hasChanges = true;

        let totalDelta = 0;
        const newOptions = m.poll.options.map((o) => {
          let count = o.votes_count;
          let voted = o.user_voted;
          let usersVoted = [...(o.users_voted || [])];
          
          if (previousOptionId && o.id === previousOptionId) {
            count = Math.max(0, count - 1);
            if (isCurrentUser) voted = false;
            usersVoted = usersVoted.filter((u) => u.id !== userId);
            totalDelta -= 1;
          }
          
          if (optionId && o.id === optionId) {
            count += 1;
            if (isCurrentUser) voted = true;
            if (user && !usersVoted.some((u) => u.id === user.id)) usersVoted.push(user);
            totalDelta += 1;
          }
          
          return { ...o, votes_count: count, user_voted: voted, users_voted: usersVoted };
        });

        return { 
          ...m, 
          poll: { 
            ...m.poll, 
            options: newOptions,
            total_votes: Math.max(0, m.poll.total_votes + totalDelta)
          } 
        };
      });

      return hasChanges ? { messages: { ...s.messages, [roomId]: updated } } : s;
    }),

  incrementUnread: (groupId) =>
    set((s) => ({
      unreadCounts: { ...s.unreadCounts, [groupId]: (s.unreadCounts[groupId] || 0) + 1 },
    })),
  incrementMention: (groupId) =>
    set((s) => ({
      mentionCounts: { ...s.mentionCounts, [groupId]: (s.mentionCounts[groupId] || 0) + 1 },
    })),
  clearUnread: (groupId) =>
    set((s) => {
      const next = { ...s.unreadCounts };
      const nextMentions = { ...s.mentionCounts };
      delete next[groupId];
      delete nextMentions[groupId];
      return { unreadCounts: next, mentionCounts: nextMentions };
    }),
  clearMention: (groupId) =>
    set((s) => {
      const next = { ...s.mentionCounts };
      delete next[groupId];
      return { mentionCounts: next };
    }),
  setUnreadCounts: (counts) => set({ unreadCounts: counts }),
}))

// Lazy import to avoid circular deps
import { useAuthStore } from "./authStore";
