import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, MessageSquare, UserPlus, UserMinus, Clock, MoreHorizontal } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { toast } from "sonner";
import { useProfileStore } from "@/store/profileStore";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { usersApi } from "@/api/users";
import { friendsApi, type FriendshipRecord } from "@/api/friends";
import { groupsApi } from "@/api/groups";
import { roomsApi } from "@/api/messages";
import { Avatar } from "@/components/user/Avatar";
import type { User, Group } from "@/types/models";

const STATUS_LABEL: Record<string, string> = {
  online: "В сети",
  offline: "Не в сети",
  busy: "Занят(а)",
  invisible: "Невидимка",
};

const STATUS_COLOR: Record<string, string> = {
  online: "#3fcf8e",
  offline: "#6b7280",
  busy: "#f16b6b",
  invisible: "#6b7280",
};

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

export function UserProfilePanel() {
  const { panelUserId, closePanel } = useProfileStore();
  const { user: me } = useAuthStore();
  const { userStatuses, groups, setActiveGroup, setActiveRoom, setNavTab, setRooms } = useChatStore();

  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [friendship, setFriendship] = useState<FriendshipRecord | null>(null);
  const [mutualFriends, setMutualFriends] = useState<User[]>([]);
  const [commonGroups, setCommonGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<"mutual-friends" | "mutual-servers">("mutual-friends");

  const isMe = me?.id === panelUserId;

  useEffect(() => {
    if (panelUserId) {
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [panelUserId]);

  useEffect(() => {
    if (!panelUserId) {
      setProfileUser(null);
      setFriendship(null);
      setMutualFriends([]);
      setCommonGroups([]);
      return;
    }

    setLoading(true);
    const myNonDmGroups = groups.filter((g) => !g.is_dm);
    Promise.all([
      usersApi.getUser(panelUserId),
      friendsApi.list(),
      friendsApi.getFriendsOf(panelUserId).catch(() => [] as User[]),
      ...myNonDmGroups.map((g) => groupsApi.getMembers(g.id).catch(() => [])),
    ]).then(([user, myFriends, theirFriends, ...memberLists]) => {
      setProfileUser(user as User);
      const myFriendsList = myFriends as typeof myFriends;
      const theirFriendIds = new Set((theirFriends as User[]).map((u) => u.id));
      const found = myFriendsList.find((f) => f.friend.id === panelUserId) ?? null;
      setFriendship(found);
      // Mutual friends: people in my friends list who are also friends with the target
      const mutual = myFriendsList.filter((f) => theirFriendIds.has(f.friend.id));
      setMutualFriends(mutual.map((f) => f.friend));
      const mutualGroups = myNonDmGroups.filter(
        (_, i) => (memberLists[i] as { user_id: string }[]).some((m) => m.user_id === panelUserId)
      );
      setCommonGroups(mutualGroups);
    }).catch(() => {
      toast.error("Не удалось загрузить профиль");
      closePanel();
    }).finally(() => setLoading(false));
  }, [panelUserId]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) handleClose();
  };

  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);

  function handleClose() {
    setVisible(false);
    setTimeout(closePanel, 200);
  }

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
        handleClose();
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
        toast.success("Заявка в друзья отправлена!");
      }
    } catch {
      toast.error("Ошибка");
    } finally {
      setActionLoading(false);
    }
  };

  if (!panelUserId) return null;

  const liveStatus = (profileUser && userStatuses[profileUser.id]) ?? profileUser?.status ?? "offline";
  const joinDate = profileUser?.created_at
    ? format(new Date(profileUser.created_at), "d MMMM yyyy г.", { locale: ru })
    : null;

  return createPortal(
    <div
      className="pmodal-backdrop"
      style={{ opacity: visible ? 1 : 0 }}
      onClick={handleBackdropClick}
    >
      <div
        className="pmodal"
        style={{ transform: visible ? "scale(1)" : "scale(0.94)", opacity: visible ? 1 : 0 }}
      >
        {/* Left column */}
        <div className="pmodal__left">
          {/* Banner */}
          <div
            className="pmodal__banner"
            style={{
              background: profileUser
                ? getBannerGradient(profileUser.id)
                : "#2a2b33",
            }}
          />

          {/* Avatar */}
          <div className="pmodal__avatar-wrap">
            <Avatar
              src={profileUser?.avatar_url}
              name={profileUser?.nickname ?? ""}
              size="xl"
              status={liveStatus as any}
              className="pmodal__avatar"
            />
          </div>

          {loading ? (
            <div className="pmodal__loading">
              <div className="pmodal__skel pmodal__skel--name" />
              <div className="pmodal__skel pmodal__skel--sub" />
            </div>
          ) : profileUser ? (
            <div className="pmodal__left-body">
              <div className="pmodal__name">{profileUser.nickname}</div>
              <div className="pmodal__username">
                @{profileUser.username}
                <span
                  className="pmodal__status-dot"
                  style={{ background: STATUS_COLOR[liveStatus] ?? STATUS_COLOR.offline }}
                />
              </div>

              {!isMe && (
                <div className="pmodal__actions">
                  <button className="pmodal__btn pmodal__btn--primary" onClick={handleSendMessage}>
                    <MessageSquare className="w-4 h-4" />
                    Сообщение
                  </button>
                  <button
                    className="pmodal__btn pmodal__btn--icon"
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
                      <UserMinus className="w-4 h-4" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                  </button>
                  <button className="pmodal__btn pmodal__btn--icon" title="Ещё">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}

              {joinDate && (
                <div className="pmodal__meta-row">
                  <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>В числе участников с</span>
                  <span className="pmodal__meta-date">{joinDate}</span>
                </div>
              )}

              {profileUser.bio && (
                <div className="pmodal__bio-section">
                  <div className="pmodal__section-title">О себе</div>
                  <p className="pmodal__bio">{profileUser.bio}</p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right column — tabs */}
        <div className="pmodal__right">
          <div className="pmodal__tabs">
            <button
              className={`pmodal__tab${activeTab === "mutual-friends" ? " pmodal__tab--active" : ""}`}
              onClick={() => setActiveTab("mutual-friends")}
            >
              {mutualFriends.length > 0 ? `${mutualFriends.length} общих друзей` : "Нет общих друзей"}
            </button>
            <button
              className={`pmodal__tab${activeTab === "mutual-servers" ? " pmodal__tab--active" : ""}`}
              onClick={() => setActiveTab("mutual-servers")}
            >
              {commonGroups.length > 0 ? `${commonGroups.length} общих групп` : "Нет общих групп"}
            </button>
          </div>

          <div className="pmodal__tab-content">
            {activeTab === "mutual-friends" && (
              <div className="pmodal__mutual-list">
                {mutualFriends.length > 0 ? (
                  mutualFriends.map((u) => (
                    <div key={u.id} className="pmodal__mutual-item">
                      <Avatar
                        src={u.avatar_url}
                        name={u.nickname}
                        size="sm"
                        className="pmodal__mutual-avatar"
                      />
                      <span className="pmodal__mutual-name">{u.nickname}</span>
                    </div>
                  ))
                ) : (
                  <span className="pmodal__empty">Нет общих друзей</span>
                )}
              </div>
            )}

            {activeTab === "mutual-servers" && (
              <div className="pmodal__mutual-list">
                {commonGroups.length > 0 ? (
                  commonGroups.slice(0, 8).map((g) => (
                    <div key={g.id} className="pmodal__mutual-item">
                      <div className="pmodal__server-icon">
                        {g.icon_url ? (
                          <img src={g.icon_url} alt={g.name} className="w-full h-full object-cover rounded-xl" />
                        ) : (
                          <span className="pmodal__server-icon-letter">{g.name.slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <span className="pmodal__mutual-name">{g.name}</span>
                    </div>
                  ))
                ) : (
                  <span className="pmodal__empty">Нет общих групп</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Close button */}
        <button className="pmodal__close" onClick={handleClose}>
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
