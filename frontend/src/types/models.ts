export type UserStatus = "online" | "offline" | "busy" | "invisible";
export type GroupRole = "owner" | "admin" | "moderator" | "member";
export type RoomType = "text" | "voice" | "announcement";
export type MessageType = "text" | "image" | "file" | "system" | "poll";

export interface PollOption {
  id: string;
  text: string;
  votes_count: number;
  user_voted: boolean;
  users_voted?: Pick<User, "id" | "username" | "nickname" | "avatar_url">[];
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  total_votes: number;
}

export interface User {
  id: string;
  username: string;
  nickname: string;
  avatar_url: string | null;
  bio: string | null;
  status: UserStatus;
  created_at: string;
}

export interface UserPrivate extends User {
  email: string;
  is_email_verified: boolean;
  role: string;
  updated_at: string;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  icon_url: string | null;
  owner_id: string;
  is_public: boolean;
  is_dm: boolean;
  invite_code: string | null;
  created_at: string;
  member_count: number;
  dm_partner?: {
    id: string;
    username: string;
    nickname: string;
    avatar_url: string | null;
    status: UserStatus;
  } | null;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: GroupRole;
  nickname: string | null;
  joined_at: string;
  user: User;
}

export interface Room {
  id: string;
  group_id: string;
  name: string;
  type: RoomType;
  is_private: boolean;
  position: number;
  created_at: string;
}

export interface MessageAttachment {
  id: string;
  url: string;
  filename: string;
  content_type: string | null;
  size_bytes: number | null;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  user_reacted: boolean;
}

export interface Message {
  id: string;
  room_id: string;
  author: {
    id: string;
    username: string;
    nickname: string;
    avatar_url: string | null;
  };
  content: string | null;
  type: MessageType;
  reply_to_id: string | null;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  edited_at: string | null;
  attachments: MessageAttachment[];
  reactions: MessageReaction[];
  poll?: Poll | null;
}

export interface VoiceParticipant {
  user_id: string;
  username: string;
  nickname: string;
  avatar_url: string | null;
  is_muted: boolean;
  is_deafened: boolean;
  is_screen_sharing: boolean;
  is_video_on: boolean;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface MessageListResponse {
  messages: Message[];
  has_more: boolean;
  next_cursor: string | null;
}

export interface UserSearchResult {
  users: User[];
  total: number;
}
