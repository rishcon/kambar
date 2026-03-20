import { useState, useCallback, useEffect, type CSSProperties } from "react";
import { Settings, Mic, Headphones, LogOut, MessageSquare, Loader2, Hash, Radio, Users } from "lucide-react";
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
  online: "#7bdaa4",
  busy: "#ff8e7f",
  idle: "#8fcfff",
  invisible: "#6e7e96",
  offline: "#6e7e96",
};

const STATUS_LABEL: Record<string, string> = {
  online: "В сети",
  busy: "Занят",
  idle: "Отошёл",
  invisible: "Невидимка",
  offline: "Не в сети",
};

const GRADIENTS = ["g-grad-0", "g-grad-1", "g-grad-2", "g-grad-3", "g-grad-4", "g-grad-5", "g-grad-6", "g-grad-7"];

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
    setDesktopPanelOpen,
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
    } catch (error) {
      setDms([]);
      const errMsg = getApiError(error);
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
  }, [addListener, navTab, refreshDMs, refreshRequestsCount]);

  useEffect(() => {
    refreshDMs();
  }, [refreshDMs]);

  useEffect(() => {
    if (navTab === "dms") refreshDMs();
  }, [navTab, refreshDMs]);

  const activeGroup = groups.find((item) => item.id === activeGroupId);
  const heroTitle = activeGroup?.name ?? (navTab === "dms" ? "Личные сообщения" : "Группы");
  const heroEyebrow = activeGroup
    ? activeGroup.is_dm ? "Диалог" : "Текущий раздел"
    : navTab === "dms" ? "Сообщения" : "Навигация";

  const handleGroupSelect = useCallback(async (group: Group) => {
    if (group.id === activeGroupId) return;
    if (!groups.find((item) => item.id === group.id)) addGroup(group);
    clearUnread(group.id);
    setLoadingGroup(group.id);
    setActiveGroup(group.id);
    setActiveRoom(null);
    try {
      const rooms = await roomsApi.getRooms(group.id);
      const list = Array.isArray(rooms) ? rooms : [];
      setRooms(group.id, list);
      const first = list.find((room) => room.type !== "voice");
      if (first) setActiveRoom(first.id);
      setDesktopPanelOpen(false);
    } catch {
      toast.error("Не удалось загрузить группу");
    } finally {
      setLoadingGroup(null);
    }
  }, [activeGroupId, addGroup, clearUnread, groups, setActiveGroup, setActiveRoom, setDesktopPanelOpen, setRooms]);

  const groupItems = groups.filter((group) => !group.is_dm);

  return (
    <>
      <section className="ch-panel ch-panel--steppe ref-panel motion-panel-enter motion-panel-enter--delayed">
        <div className="ref-panel__header motion-rise" style={{ "--motion-index": 0 } as CSSProperties}>
          <div>
            <div className="ref-panel__eyebrow">{heroEyebrow}</div>
            <h2 className="ref-panel__title">{heroTitle}</h2>
          </div>
          <button type="button" className="ref-panel__settings" title="Настройки" onClick={() => setShowGroupSettings(true)}>
            <Settings className="h-4 w-4" />
          </button>
        </div>

        <div className="ref-panel__body">
          {navTab === "groups" && (
            <div className="ref-panel__section motion-rise" style={{ "--motion-index": 1 } as CSSProperties}>
              <div className="ref-panel__section-label">Текстовые каналы</div>
              <div className="ref-panel__list scrollbar-hide">
                {groupItems.length === 0 && (
                  <div className="ref-panel__empty">
                    <div className="ref-panel__empty-icon"><Users className="h-5 w-5" /></div>
                    <p>Пока нет групп. Создайте первую и соберите людей в одном месте.</p>
                  </div>
                )}

                {groupItems.map((group, index) => {
                  const isActive = activeGroupId === group.id;
                  const isLoading = loadingGroup === group.id;
                  const unread = unreadCounts[group.id] || 0;
                  const mention = (mentionCounts[group.id] || 0) > 0;

                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => handleGroupSelect(group)}
                      className={cn("ref-panel__item motion-card-enter", isActive && "is-active")}
                      style={{ "--motion-index": index } as CSSProperties}
                    >
                      <div className={cn("ref-panel__avatar", !group.icon_url ? getGradient(group.id) : "")}>
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : group.icon_url ? (
                          <img src={group.icon_url} alt={group.name} className="h-full w-full object-cover" />
                        ) : (
                          group.name.slice(0, 2).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1 text-left">
                        <p className="ref-panel__item-title">{group.name}</p>
                        <p className="ref-panel__item-meta">
                          {group.member_count > 0 ? `${group.member_count} участников` : "Группа"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {mention && !isActive && <span className="ref-panel__mention">@</span>}
                        {unread > 0 && !isActive ? (
                          <span className="ref-panel__badge">{unread > 99 ? "99+" : unread}</span>
                        ) : (
                          <span className="ref-panel__dot" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {navTab === "dms" && (
            <div className="ref-panel__section motion-rise" style={{ "--motion-index": 1 } as CSSProperties}>
              <div className="ref-panel__section-label">Личные сообщения</div>

              <button
                type="button"
                onClick={() => setShowFriendsModal(true)}
                className="ref-panel__item ref-panel__item--friends motion-card-enter"
                style={{ "--motion-index": 0 } as CSSProperties}
              >
                <div className="ref-panel__friends-icon"><Users className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="ref-panel__item-title">Друзья</p>
                  <p className="ref-panel__item-meta">Запросы, контакты и быстрые диалоги</p>
                </div>
                {friendRequestsCount > 0 && <span className="ref-panel__badge">{friendRequestsCount}</span>}
              </button>

              <div className="ref-panel__list scrollbar-hide">
                {loadingDms && dms.length === 0 && (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-5 w-5 animate-spin text-white/40" />
                  </div>
                )}

                {!loadingDms && dms.length === 0 && (
                  <div className="ref-panel__empty">
                    <div className="ref-panel__empty-icon"><MessageSquare className="h-5 w-5" /></div>
                    <p>Диалогов пока нет. Начните личное сообщение из списка друзей.</p>
                  </div>
                )}

                {dms.map((dm, index) => {
                  const isActive = activeGroupId === dm.id;
                  const unread = unreadCounts[dm.id] || 0;
                  const mention = (mentionCounts[dm.id] || 0) > 0;
                  const partnerId = dm.dm_partner?.id;
                  const partnerStatus = (partnerId ? userStatuses[partnerId] : null) ?? dm.dm_partner?.status ?? "offline";
                  const partnerDotColor = STATUS_BG[partnerStatus] ?? STATUS_BG.offline;

                  return (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => handleGroupSelect(dm)}
                      className={cn("ref-panel__item motion-card-enter", isActive && "is-active")}
                      style={{ "--motion-index": index + 1 } as CSSProperties}
                    >
                      <div className="relative flex-shrink-0">
                        <Avatar src={dm.icon_url} name={dm.name} size="md" />
                        <span className="ref-panel__status-dot" style={{ background: partnerDotColor }} />
                      </div>

                      <div className="min-w-0 flex-1 text-left">
                        <p className="ref-panel__item-title">{dm.name}</p>
                        <p className="ref-panel__item-meta">Нажмите, чтобы открыть</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {mention && !isActive && <span className="ref-panel__mention">@</span>}
                        {unread > 0 && !isActive ? <span className="ref-panel__badge">{unread > 99 ? "99+" : unread}</span> : <span className="ref-panel__dot" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="ref-panel__footer motion-rise" style={{ "--motion-index": 2 } as CSSProperties}>
          {activeGroup && (
            <button type="button" onClick={() => setShowGroupSettings(true)} className="ref-panel__room-chip">
              <span className="ref-panel__room-icon">
                {activeRoomId ? <Hash className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />}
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
  const userStatuses = useChatStore((state) => state.userStatuses);
  const resolvedStatus = user?.id ? (userStatuses[user.id] || user.status || "offline") : "offline";
  const statusColor = STATUS_BG[resolvedStatus] ?? "#7b6c62";
  const statusLabel = STATUS_LABEL[resolvedStatus] ?? "Не в сети";

  return (
    <div className="ref-panel-user motion-rise" style={{ "--motion-index": 3 } as CSSProperties}>
      <button type="button" onClick={onSettings} className="ref-panel-user__identity">
        <div className="relative flex-shrink-0">
          <Avatar src={user?.avatar_url ?? null} name={user?.nickname ?? "?"} size="md" />
          <span className="ref-panel-user__status-dot" style={{ background: statusColor }} />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="ref-panel-user__name">{user?.nickname ?? "..."}</p>
          <p className="ref-panel-user__status" style={{ color: statusColor }}>{statusLabel}</p>
        </div>
      </button>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {[
          { icon: <Mic className="h-4 w-4" strokeWidth={1.7} />, title: "Микрофон", action: () => toast.info("Скоро") },
          { icon: <Headphones className="h-4 w-4" strokeWidth={1.7} />, title: "Звук", action: () => toast.info("Скоро") },
          { icon: <Settings className="h-4 w-4" strokeWidth={1.7} />, title: "Настройки", action: onSettings },
          { icon: <LogOut className="h-4 w-4" strokeWidth={1.7} />, title: "Выйти", action: onLogout },
        ].map(({ icon, title, action }) => (
          <button key={title} type="button" title={title} onClick={action} className="ref-panel-user__action">
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
