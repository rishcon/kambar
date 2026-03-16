import { apiClient } from "./client";
import type { UserPrivate, TokenResponse } from "@/types/models";

export const authApi = {
  register: async (data: {
    username: string;
    email: string;
    nickname: string;
    password: string;
  }): Promise<UserPrivate> => {
    const res = await apiClient.post("/auth/register", data);
    return res.data;
  },

  login: async (email: string, password: string): Promise<TokenResponse> => {
    const res = await apiClient.post("/auth/login", { email, password });
    return res.data;
  },

  refresh: async (refreshToken: string): Promise<TokenResponse> => {
    const res = await apiClient.post("/auth/refresh", { refresh_token: refreshToken });
    return res.data;
  },

  logout: async (refreshToken: string): Promise<void> => {
    await apiClient.post("/auth/logout", { refresh_token: refreshToken });
  },

  forgotPassword: async (email: string): Promise<void> => {
    await apiClient.post("/auth/forgot-password", { email });
  },

  resetPassword: async (token: string, newPassword: string): Promise<void> => {
    await apiClient.post("/auth/reset-password", { token, new_password: newPassword });
  },

  verifyEmail: async (code: string): Promise<void> => {
    await apiClient.post("/auth/verify-email", { code });
  },
};
