import { apiClient } from "./client";
import type { Group, GroupMember } from "@/types/models";

export const groupsApi = {
  getMyGroups: async (): Promise<Group[]> => {
    const res = await apiClient.get("/groups");
    return res.data;
  },

  createGroup: async (data: { name: string; description?: string; is_public?: boolean }): Promise<Group> => {
    const res = await apiClient.post("/groups", data);
    return res.data;
  },

  getGroup: async (groupId: string): Promise<Group> => {
    const res = await apiClient.get(`/groups/${groupId}`);
    return res.data;
  },

  updateGroup: async (groupId: string, data: Partial<{ name: string; description: string; is_public: boolean }>): Promise<Group> => {
    const res = await apiClient.patch(`/groups/${groupId}`, data);
    return res.data;
  },

  uploadGroupIcon: async (groupId: string, file: File): Promise<Group> => {
    const form = new FormData();
    form.append("file", file);
    const res = await apiClient.put(`/groups/${groupId}/icon`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  deleteGroup: async (groupId: string): Promise<void> => {
    await apiClient.delete(`/groups/${groupId}`);
  },

  joinGroup: async (inviteCode: string): Promise<Group> => {
    const res = await apiClient.post("/groups/join", { invite_code: inviteCode });
    return res.data;
  },

  inviteUser: async (groupId: string, userId: string): Promise<GroupMember> => {
    const res = await apiClient.post(`/groups/${groupId}/invite`, { user_id: userId });
    return res.data;
  },

  getMembers: async (groupId: string): Promise<GroupMember[]> => {
    const res = await apiClient.get(`/groups/${groupId}/members`);
    return res.data;
  },

  updateMemberRole: async (groupId: string, userId: string, role: string): Promise<GroupMember> => {
    const res = await apiClient.patch(`/groups/${groupId}/members/${userId}`, { role });
    return res.data;
  },

  kickMember: async (groupId: string, userId: string): Promise<void> => {
    await apiClient.delete(`/groups/${groupId}/members/${userId}`);
  },

  leaveGroup: async (groupId: string): Promise<void> => {
    await apiClient.post(`/groups/${groupId}/leave`);
  },

  getDMs: async (): Promise<Group[]> => {
    const res = await apiClient.get("/groups/dm");
    return res.data;
  },

  startConversation: async (userId: string): Promise<Group> => {
    const res = await apiClient.post(`/groups/dm/${userId}`);
    return res.data;
  },
};
