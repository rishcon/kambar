import { useState, useCallback, useEffect } from "react";
import {
  Settings,
  Mic,
  Headphones,
  LogOut,
  MessageSquare,
  Loader2,
  Hash,
  Radio,
  Users,
  Compass,
} from "lucide-react";
import { toast } from "sonner";
import { roomsApi } from "@/api/messages";
import { friendsApi } from "@/api/friends";
import { groupsApi } from "@/api/groups";
import { getApiError } from "@/api/client";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { Avatar } from "@/components/user/Avatar";
import { UserStatusModal } from "@/components/user/UserStatusModal";
import { GroupSettingsModal } from "./GroupSettingsModal";
import { FriendsModal } from "./FriendsModal";
import { cn } from "@/utils/cn";
import type { Group } from "@/types/models";

const STATUS_BG: Record<string, string> = {
  online: "#3ff2a4",
  busy: "#ff6b77",
  idle: "#f7bf51",
  invisible: "#55607b",
  offline: "#55607b",
};

const GRADIENTS = [
  "g-grad-0", "g-grad-1", "g-grad-2", "g-grad-3",
  "g-grad-4", "g-grad-5", "g-grad-6", "g-grad-7",
];

function getGradient(id: string) {
  const n = id.charCodeAt(0) + id.charCodeAt(id.length - 1);
  return GRADIENTS[n % GRADIENTS.length];
}

export function ChannelPanel() {
  const {
    navTab,
    activeGroupId,
    groups,
    activeRoomId,
    setActiveGroup,
    setActiveRoom,
    setRooms,
    addGroup,
    clearUnread,
    unreadCounts,
    mentionCounts,
    setDmGroups,
    userStatuses,
  } = useChatStore();
  const { user, logout } = useAuthStore();
  const [showUserModal, setShowUserModal] = useState(false);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [loadingGroup, setLoadingGroup] = useState<string | null>(null);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [friendRequestsCount, setFriendRequestsCount] = useState(0);
  const [dms, setDms] = useState<Group[]>([]);
  const [loadingDms, setLoadingDms] = useState(false);

  const { addListener } = useWebSocket();

  const refreshRequestsCount = useCallback(async () => {
    try {
      const requests = await friendsApi.requests();
      setFriendRequestsCount(requests.length);
    } catch {}
  }, []);

  const refreshDMs = useCallback(async () => {
    setLoadingDms(true);
    try {
      const list = await groupsApi.getDMs();
      const arr = Array.isArray(list) ? list : [];
      setDms(arr);
      setDmGroups(arr);
    } catch (e) {
      setDms([]);
      const errMsg = getApiError(e);
      toast.error(errMsg === "Неизвестная ошибка" ? "Не удалось загрузить сообщения" : errMsg);
    } finally {
      setLoadingDms(false);
    }
  }, [setDmGroups]);

  useEffect(() => {
    refreshRequestsCount();
    const unsub = addListener((event) => {
      if (
        event.type === "friend.request" ||
        event.type === "friend.accepted" ||
        event.type === "friend.removed" ||
        event.type === "message.new"
      ) {
        refreshRequestsCount();
        if (navTab === "dms") refreshDMs();
      }
    });
    return () => {
      unsub();
    };
  }, [addListener, refreshDMs, refreshRequestsCount, navTab]);

  useEffect(() => {
    refreshDMs();
  }, [refreshDMs]);

  useEffect(() => {
    if (navTab === "dms") refreshDMs();
  }, [navTab, refreshDMs]);

  const activeGroup = groups.find((g) => g.id === activeGroupId);
  const heroTitle = activeGroup?.name ?? (navTab === "dms" ? "Личные сообщения" : navTab === "groups" ? "Группы" : "Обзор");
  const heroEyebrow = activeGroup ? (activeGroup.is_dm ? "Диалог" : "Текущая группа") : (navTab === "dms" ? "Сообщения" : navTab === "groups" ? "Навигация" : "Раздел");

  const handleGroupSelect = useCallback(async (group: Group) => {
    if (group.id === activeGroupId) return;
    if (!groups.find((g) => g.id === group.id)) addGroup(group);
    clearUnread(group.id);
    setLoadingGroup(group.id);
    setActiveGroup(group.id);
    setActiveRoom(null);
    try {
      const rooms = await roomsApi.getRooms(group.id);
      const list = Array.isArray(rooms) ? rooms : [];
      setRooms(group.id, list);
      const first = list.find((r) => r.type !== "voice");
      if (first) setActiveRoom(first.id);
    } catch {
      toast.error("Не удалось загрузить группу");
    } finally {
      setLoadingGroup(null);
    }
  }, [activeGroupId, groups, addGroup, clearUnread, setActiveGroup, setActiveRoom, setRooms]);

  return (
    <>
      <section className="ch-panel">
        <div className="ch-panel__hero">
          <div>
            <p className="ch-panel__eyebrow">{heroEyebrow}</p>
            <h2 className="ch-panel__title">{heroTitle}</h2>
          </div>
          <button className="btn-icon" title="Настройки" onClick={() => setShowGroupSettings(true)}>
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {navTab === "groups" && (
          <>
            <div className="px-4 pt-2 pb-1">
              <div className="ch-section-label"><span>Текстовые каналы</span></div>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0 px-3 pb-3 scrollbar-hide flex flex-col gap-1.5">
              {groups.filter((g) => !g.is_dm).length === 0 && (
                <div className="panel-empty-state">
                  <div className="panel-empty-state__icon"><Users className="w-5 h-5" /></div>
                  <p>Пока нет групп. Создайте первую и соберите людей в одно место.</p>
                </div>
              )}

              {groups.filter((g) => !g.is_dm).map((group) => {
                const isActive = activeGroupId === group.id;
                const isLoading = loadingGroup === group.id;
                const unread = unreadCounts[group.id] || 0;
                const mention = (mentionCounts[group.id] || 0) > 0;
                return (
                  <button
                    key={group.id}
                    onClick={() => handleGroupSelect(group)}
                    className="channel-card"
                    data-active={isActive ? "true" : "false"}
                  >
                    <div
                      className={cn(
                        "channel-card__avatar",
                        !group.icon_url ? getGradient(group.id) : "",
                      )}
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : group.icon_url ? (
                        <img src={group.icon_url} alt={group.name} className="w-full h-full object-cover" />
                      ) : (
                        group.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="channel-card__title">{group.name}</p>
                      <p className="channel-card__meta">
                        {group.member_count > 0 ? `${group.member_count} участников` : "Группа"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {mention && !isActive && <span className="channel-card__mention">@</span>}
                      {unread > 0 && !isActive ? (
                        <span className="channel-card__badge">{unread > 99 ? "99+" : unread}</span>
                      ) : (
                        <span className="channel-card__dot" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {navTab === "dms" && (
          <div className="flex-1 flex flex-col min-h-0 px-3 pb-3">
            <div className="px-1 pt-2 pb-3">
              <div className="ch-section-label"><span>Личные сообщения</span></div>
            </div>

            <button onClick={() => setShowFriendsModal(true)} className="friends-entry">
              <div className="friends-entry__icon"><Users className="w-5 h-5" /></div>
              <div className="min-w-0 flex-1 text-left">
                <p className="friends-entry__title">Друзья</p>
                <p className="friends-entry__meta">Запросы, контакты и быстрые диалоги</p>
              </div>
              {friendRequestsCount > 0 && <span className="channel-card__badge">{friendRequestsCount}</span>}
            </button>

            <div className="flex-1 overflow-y-auto scrollbar-hide pt-3 flex flex-col gap-1.5">
              {loadingDms && dms.length === 0 && (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-white/40" />
                </div>
              )}

              {!loadingDms && dms.length === 0 && (
                <div className="panel-empty-state">
                  <div className="panel-empty-state__icon"><MessageSquare className="w-5 h-5" /></div>
                  <p>Диалогов пока нет. Начните личное сообщение из списка друзей.</p>
                </div>
              )}

              {dms.map((dm) => {
                const isActive = activeGroupId === dm.id;
                const unread = unreadCounts[dm.id] || 0;
                const mention = (mentionCounts[dm.id] || 0) > 0;
                const partnerId = dm.dm_partner?.id;
                const partnerStatus = (partnerId ? userStatuses[partnerId] : null) ?? dm.dm_partner?.status ?? "offline";
                const partnerDotColor = STATUS_BG[partnerStatus] ?? STATUS_BG.offline;
                return (
                  <button key={dm.id} onClick={() => handleGroupSelect(dm)} className="channel-card" data-active={isActive ? "true" : "false"}>
                    <div className="relative flex-shrink-0">
                      <Avatar src={dm.icon_url} name={dm.name} size="md" />
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2" style={{ background: partnerDotColor, borderColor: "#2b2c31" }} />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="channel-card__title">{dm.name}</p>
                      <p className="channel-card__meta">Нажмите, чтобы открыть</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {mention && !isActive && <span className="channel-card__mention">@</span>}
                      {unread > 0 && !isActive ? <span className="channel-card__badge">{unread > 99 ? "99+" : unread}</span> : <span className="channel-card__dot" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {navTab === "discover" && (
          <div className="flex-1 flex flex-col min-h-0 px-4 py-4">
            <div className="discover-card">
              <div className="discover-card__icon"><Compass className="w-5 h-5" /></div>
              <h3>Обзор скоро появится</h3>
              <p>Тут будет витрина новых серверов, открытых комнат и подборок по интересам.</p>
            </div>
          </div>
        )}

        <div className="px-4 pb-3">
          {activeGroup && (
            <button
              onClick={() => setShowGroupSettings(true)}
              className="active-room-chip"
            >
              <span className="active-room-chip__icon">
                {activeRoomId ? <Hash className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              </span>
              <span className="truncate">{activeGroup.name}</span>
            </button>
          )}
        </div>

        <UserPanel user={user} onSettings={() => setShowUserModal(true)} onLogout={logout} />
      </section>

      <FriendsModal open={showFriendsModal} onClose={() => setShowFriendsModal(false)} />
      {showUserModal && <UserStatusModal open={showUserModal} onClose={() => setShowUserModal(false)} />}
      {showGroupSettings && activeGroup && (
        <GroupSettingsModal open={showGroupSettings} onClose={() => setShowGroupSettings(false)} group={activeGroup} />
      )}
    </>
  );
}

function UserPanel({
  user,
  onSettings,
  onLogout,
}: {
  user: import("@/types/models").UserPrivate | null;
  onSettings: () => void;
  onLogout: () => void;
}) {
  const STATUS_LABEL: Record<string, string> = {
    online: "В сети",
    busy: "Занят",
    idle: "Отошёл",
    invisible: "Невидимка",
    offline: "Не в сети",
  };
  const userStatuses = useChatStore((s) => s.userStatuses);
  const resolvedStatus = user?.id ? (userStatuses[user.id] || user.status || "offline") : "offline";
  const statusColor = STATUS_BG[resolvedStatus] ?? "#55607b";
  const statusLabel = STATUS_LABEL[resolvedStatus] ?? "Не в сети";

  return (
    <div className="user-panel">
      <button onClick={onSettings} className="user-panel__identity">
        <div className="relative flex-shrink-0">
          <Avatar src={user?.avatar_url ?? null} name={user?.nickname ?? "?"} size="md" />
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2" style={{ background: statusColor, borderColor: "#2b2c31" }} />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="user-panel__name">{user?.nickname ?? "..."}</p>
          <p className="user-panel__status" style={{ color: statusColor }}>{statusLabel}</p>
        </div>
      </button>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {[
          { icon: <Mic className="w-4 h-4" strokeWidth={1.7} />, title: "Микрофон", action: () => toast.info("Скоро") },
          { icon: <Headphones className="w-4 h-4" strokeWidth={1.7} />, title: "Звук", action: () => toast.info("Скоро") },
          { icon: <Settings className="w-4 h-4" strokeWidth={1.7} />, title: "Настройки", action: onSettings },
          { icon: <LogOut className="w-4 h-4" strokeWidth={1.7} />, title: "Выйти", action: onLogout },
        ].map(({ icon, title, action }) => (
          <button key={title} title={title} onClick={action} className="btn-icon">
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
