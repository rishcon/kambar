import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageSquare, UserPlus, UserMinus, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { useProfileStore } from "@/store/profileStore";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { usersApi } from "@/api/users";
import { friendsApi, type FriendshipRecord } from "@/api/friends";
import { groupsApi } from "@/api/groups";
import { roomsApi } from "@/api/messages";
import { Avatar } from "@/components/user/Avatar";
import type { User } from "@/types/models";

const STATUS_LABEL: Record<string, string> = {
  online: "В сети",
  offline: "Не в сети",
  busy: "Занят(а)",
  invisible: "Невидимка",
};

const STATUS_COLOR: Record<string, string> = {
  online: "#3fcf8e",
  offline: "#465a78",
  busy: "#f16b6b",
  invisible: "#465a78",
};

// Gradient banners per user (deterministic from userId)
function getBannerGradient(userId: string) {
  const gradients = [
    "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
    "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
    "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    "linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)",
    "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
    "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
  ];
  const idx = userId.charCodeAt(0) % gradients.length;
  return gradients[idx];
}

export function UserProfilePopover() {
  const { popoverUserId, popoverAnchor, closePopover, openPanel } = useProfileStore();
  const { user: me } = useAuthStore();
  const { userStatuses, setActiveGroup, setActiveRoom, setNavTab, setRooms } = useChatStore();

  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [friendship, setFriendship] = useState<FriendshipRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isMe = me?.id === popoverUserId;

  // Fetch user + friendship when popover opens
  useEffect(() => {
    if (!popoverUserId) {
      setProfileUser(null);
      setFriendship(null);
      return;
    }
    setLoading(true);
    Promise.all([
      usersApi.getUser(popoverUserId),
      friendsApi.list(),
    ]).then(([user, friends]) => {
      setProfileUser(user);
      const found = friends.find((f) => f.friend.id === popoverUserId) ?? null;
      setFriendship(found);
    }).catch(() => {
      toast.error("Не удалось загрузить профиль");
      closePopover();
    }).finally(() => setLoading(false));
  }, [popoverUserId]);

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        closePopover();
      }
    }
    if (popoverUserId) {
      setTimeout(() => document.addEventListener("mousedown", handle), 0);
    }
    return () => document.removeEventListener("mousedown", handle);
  }, [popoverUserId, closePopover]);

  // Close on Escape
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") closePopover();
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [closePopover]);

  if (!popoverUserId || !popoverAnchor) return null;

  // Position the popover so it doesn't go off screen
  const POPOVER_W = 280;
  const POPOVER_H = 340;
  const MARGIN = 12;
  let left = popoverAnchor.x + MARGIN;
  let top = popoverAnchor.y;
  if (left + POPOVER_W > window.innerWidth - MARGIN) {
    left = popoverAnchor.x - POPOVER_W - MARGIN;
  }
  if (top + POPOVER_H > window.innerHeight - MARGIN) {
    top = window.innerHeight - POPOVER_H - MARGIN;
  }
  if (top < MARGIN) top = MARGIN;

  const liveStatus = (profileUser && userStatuses[profileUser.id]) ?? profileUser?.status ?? "offline";

  const handleSendMessage = async () => {
    if (!profileUser) return;
    try {
      const dmGroup = await groupsApi.startConversation(profileUser.id);
      const dmRooms = await roomsApi.getRooms(dmGroup.id);
      if (dmRooms?.length) {
        setRooms(dmGroup.id, dmRooms);
        setNavTab("dms");
        setActiveGroup(dmGroup.id);
        setActiveRoom(dmRooms[0].id);
        closePopover();
      }
    } catch {
      toast.error("Не удалось открыть переписку");
    }
  };

  const handleFriendAction = async () => {
    if (!profileUser) return;
    setActionLoading(true);
    try {
      if (friendship?.status === "accepted") {
        await friendsApi.remove(friendship.id);
        setFriendship(null);
        toast.success("Удалён из друзей");
      } else if (!friendship) {
        await friendsApi.sendRequest(profileUser.id);
        toast.success("Заявка отправлена!");
      }
    } catch {
      toast.error("Ошибка");
    } finally {
      setActionLoading(false);
    }
  };

  return createPortal(
    <div
      ref={popoverRef}
      className="profile-popover"
      style={{ left, top, width: POPOVER_W }}
    >
      {/* Banner */}
      <div
        className="profile-popover__banner"
        style={{ background: profileUser ? getBannerGradient(profileUser.id) : "#1e1f26" }}
      />

      {/* Close button */}
      <button className="profile-popover__close" onClick={closePopover}>
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Avatar */}
      <div className="profile-popover__avatar-wrap">
        <Avatar
          src={profileUser?.avatar_url}
          name={profileUser?.nickname ?? ""}
          size="xl"
          status={liveStatus as any}
        />
      </div>

      {loading ? (
        <div className="profile-popover__body">
          <div className="profile-popover__skeleton" />
          <div className="profile-popover__skeleton profile-popover__skeleton--sm" />
        </div>
      ) : profileUser ? (
        <div className="profile-popover__body">
          <div className="profile-popover__name">{profileUser.nickname}</div>
          <div className="profile-popover__username">@{profileUser.username}</div>
          <div className="profile-popover__status-row">
            <span
              className="profile-popover__status-dot"
              style={{ background: STATUS_COLOR[liveStatus] ?? STATUS_COLOR.offline }}
            />
            <span className="profile-popover__status-text">
              {STATUS_LABEL[liveStatus] ?? "Не в сети"}
            </span>
          </div>

          {profileUser.bio && (
            <p className="profile-popover__bio">{profileUser.bio}</p>
          )}

          {!isMe && (
            <div className="profile-popover__actions">
              <button
                className="profile-popover__btn profile-popover__btn--primary"
                onClick={handleSendMessage}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Написать
              </button>
              <button
                className="profile-popover__btn profile-popover__btn--secondary"
                onClick={handleFriendAction}
                disabled={actionLoading || friendship?.status === "pending"}
                title={
                  friendship?.status === "accepted"
                    ? "Удалить из друзей"
                    : friendship?.status === "pending"
                    ? "Заявка отправлена"
                    : "Добавить в друзья"
                }
              >
                {friendship?.status === "accepted" ? (
                  <UserMinus className="w-3.5 h-3.5" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}

          <button
            className="profile-popover__open-full"
            onClick={() => openPanel(profileUser.id)}
          >
            Открыть профиль
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
