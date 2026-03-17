import { apiClient } from "./client";
import type { User } from "@/types/models";

export interface FriendshipRecord {
  id: string;
  status: "pending" | "accepted" | "rejected";
  friend: User;
}

export const friendsApi = {
  /** All accepted friends */
  list: async (): Promise<FriendshipRecord[]> => {
    const res = await apiClient.get("/friends");
    return Array.isArray(res.data) ? res.data : Array.isArray(res.data?.items) ? res.data.items : [];
  },

  /** Incoming pending requests */
  requests: async (): Promise<FriendshipRecord[]> => {
    const res = await apiClient.get("/friends/requests");
    return Array.isArray(res.data) ? res.data : Array.isArray(res.data?.items) ? res.data.items : [];
  },

  /** Send a friend request by user_id */
  sendRequest: async (userId: string): Promise<void> => {
    await apiClient.post("/friends/request", { user_id: userId });
  },

  /** Accept a friend request by friendship id */
  accept: async (friendshipId: string): Promise<void> => {
    await apiClient.post(`/friends/${friendshipId}/accept`);
  },

  /** Reject a friend request */
  reject: async (friendshipId: string): Promise<void> => {
    await apiClient.post(`/friends/${friendshipId}/reject`);
  },

  /** Get accepted friends of any user (for mutual friends calculation) */
  getFriendsOf: async (userId: string): Promise<User[]> => {
    const res = await apiClient.get(`/friends/of/${userId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Remove a friend by user_id */
  remove: async (userId: string): Promise<void> => {
    await apiClient.delete(`/friends/${userId}`);
  },
};
