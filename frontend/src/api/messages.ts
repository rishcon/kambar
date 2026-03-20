import { apiClient } from "./client";
import type { Message, MessageListResponse } from "@/types/models";

export const messagesApi = {
  getMessages: async (roomId: string, limit = 50, before?: string): Promise<MessageListResponse> => {
    const params: Record<string, unknown> = { limit };
    if (before) params.before = before;
    const res = await apiClient.get(`/rooms/${roomId}/messages`, { params });
    return res.data;
  },

  sendMessage: async (roomId: string, content: string, replyToId?: string, poll?: { question: string, options: string[] }): Promise<Message> => {
    const res = await apiClient.post(`/rooms/${roomId}/messages`, {
      content: content || " ", // backend expects content or poll
      reply_to_id: replyToId ?? null,
      poll: poll ?? null,
    });
    return res.data;
  },

  uploadFile: async (
    roomId: string,
    file: File,
    content?: string,
    replyToId?: string,
    onProgress?: (percent: number) => void,
  ): Promise<Message> => {
    const form = new FormData();
    form.append("file", file);
    if (content && content.trim()) form.append("content", content.trim());
    if (replyToId) form.append("reply_to_id", replyToId);
    const res = await apiClient.post(`/rooms/${roomId}/messages/upload`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        const percent = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)));
        onProgress(percent);
      },
    });
    return res.data;
  },

  editMessage: async (roomId: string, messageId: string, content: string): Promise<Message> => {
    const res = await apiClient.patch(`/rooms/${roomId}/messages/${messageId}`, { content });
    return res.data;
  },

  deleteMessage: async (roomId: string, messageId: string): Promise<void> => {
    await apiClient.delete(`/rooms/${roomId}/messages/${messageId}`);
  },

  addReaction: async (roomId: string, messageId: string, emoji: string): Promise<void> => {
    await apiClient.post(`/rooms/${roomId}/messages/${messageId}/reactions`, { emoji });
  },

  removeReaction: async (roomId: string, messageId: string, emoji: string): Promise<void> => {
    await apiClient.delete(`/rooms/${roomId}/messages/${messageId}/reactions/${emoji}`);
  },

  votePoll: async (roomId: string, pollId: string, optionId: string): Promise<void> => {
    await apiClient.post(`/rooms/${roomId}/polls/${pollId}/vote`, { option_id: optionId });
  },

  markRead: async (roomId: string): Promise<void> => {
    await apiClient.post(`/rooms/${roomId}/read`);
  },

  getUnreadCounts: async (): Promise<Record<string, number>> => {
    const res = await apiClient.get("/rooms/unread");
    return res.data;
  },
};

export const roomsApi = {
  getRooms: async (groupId: string) => {
    const res = await apiClient.get(`/groups/${groupId}/rooms`);
    return res.data;
  },

  createRoom: async (groupId: string, data: { name: string; type?: string; is_private?: boolean }) => {
    const res = await apiClient.post(`/groups/${groupId}/rooms`, data);
    return res.data;
  },

  updateRoom: async (groupId: string, roomId: string, data: Partial<{ name: string; is_private: boolean; position: number }>) => {
    const res = await apiClient.patch(`/groups/${groupId}/rooms/${roomId}`, data);
    return res.data;
  },

  deleteRoom: async (groupId: string, roomId: string) => {
    await apiClient.delete(`/groups/${groupId}/rooms/${roomId}`);
  },

  joinVoice: async (roomId: string) => {
    await apiClient.post(`/rooms/${roomId}/voice/join`);
  },

  leaveVoice: async (roomId: string) => {
    await apiClient.post(`/rooms/${roomId}/voice/leave`);
  },

  getVoiceParticipants: async (roomId: string) => {
    const res = await apiClient.get(`/rooms/${roomId}/voice/participants`);
    return res.data;
  },
};
