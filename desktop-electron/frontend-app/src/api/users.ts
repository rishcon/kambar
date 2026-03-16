import { apiClient } from "./client";
import type { User, UserPrivate, UserSearchResult } from "@/types/models";

export const usersApi = {
  getMe: async (): Promise<UserPrivate> => {
    const res = await apiClient.get("/users/me");
    return res.data;
  },

  updateMe: async (data: Partial<{ nickname: string; bio: string; status: string }>): Promise<UserPrivate> => {
    const res = await apiClient.patch("/users/me", data);
    return res.data;
  },

  uploadAvatar: async (file: File): Promise<UserPrivate> => {
    const form = new FormData();
    form.append("file", file);
    const res = await apiClient.put("/users/me/avatar", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await apiClient.post("/users/me/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },

  getUser: async (userId: string): Promise<User> => {
    const res = await apiClient.get(`/users/${userId}`);
    return res.data;
  },

  searchUsers: async (query: string, limit = 20, offset = 0): Promise<UserSearchResult> => {
    const res = await apiClient.get("/users/search", { params: { q: query, limit, offset } });
    return res.data;
  },
};
