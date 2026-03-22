import { useState, useEffect, useMemo, useCallback, type CSSProperties } from "react";
import { Hash, Loader2, Crown, ShieldCheck, User, MoreHorizontal, FileText, X, Phone, Plus } from "lucide-react";
import { SharedMediaModal } from "@/components/chat/SharedMediaModal";
import { ChatInfoModal } from "@/components/chat/ChatInfoModal";
import { GroupSettingsModal } from "@/components/layout/GroupSettingsModal";
import { DmInfoModal } from "@/components/chat/ChatHeader";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { groupsApi } from "@/api/groups";
import { MessageList } from "@/components/chat/MessageList";
import { MessageInput } from "@/components/chat/MessageInput";
import { Avatar } from "@/components/user/Avatar";
import type { Message, GroupMember, UserStatus } from "@/types/models";
import { useCallStore } from "@/store/callStore";
import { useGroupCallStore } from "@/store/groupCallStore";
import { useCall } from "@/hooks/useCall";
import { useGroupCall } from "@/hooks/useGroupCall";
import { CallScene } from "@/components/call/CallScene";
import { useProfileStore } from "@/store/profileStore";
import { CallInlineBanner } from "@/components/call/CallInlineBanner";
import type { MentionCandidate } from "@/utils/mentions";

const ROLE_ICON: Record<string, React.ReactNode> = {
  owner: <Crown className="w-3 h-3" style={{ color: "var(--gold)" }} />,
  admin: <ShieldCheck className="w-3 h-3" style={{ color: "var(--danger)" }} />,
  moderator: <ShieldCheck className="w-3 h-3" style={{ color: "var(--cyan)" }} />,
  member: <User className="w-3 h-3" style={{ color: "var(--t3)" }} />,
};

const STATUS_BG: Record<string, string> = {
  online: "#34D399",
  busy: "#F87171",
  idle: "#FBBF24",
  invisible: "#495070",
  offline: "#495070",
};

const STATUS_LABEL_RU: Record<string, string> = {
  online: "В сети",
  busy: "Не беспокоить",
  idle: "Нет на месте",
  invisible: "Невидимый",
  offline: "Не в сети",
};

const GROUP_GRADIENTS = [
  "linear-gradient(135deg,#818CF8,#38BDF8)",
  "linear-gradient(135deg,#F472B6,#818CF8)",
  "linear-gradient(135deg,#34D399,#38BDF8)",
  "linear-gradient(135deg,#FCD34D,#F97316)",
  "linear-gradient(135deg,#10B981,#06B6D4)",
  "linear-gradient(135deg,#A78BFA,#EC4899)",
  "linear-gradient(135deg,#F97316,#EAB308)",
  "linear-gradient(135deg,#67E8F9,#818CF8)",
];

export function ChatPage() {
  const { activeRoomId, activeGroupId, groups, rooms, messages: allMessages, userStatuses, setActiveGroup, setActiveRoom } = useChatStore();
  const { user } = useAuthStore();
  const { openPanel } = useProfileStore();
  const { mode, peer, participants: dmParticipants, targetGroupId, callStartedAt, isMuted } = useCallStore();
  const {
    groupId: activeCallGroupId,
    groupName: activeCallGroupName,
    activeRoomLabel,
    participants: activeGroupParticipants,
    lastKnownParticipants,
    localStream,
    incomingCall,
    ongoingCallsByGroup,
    isMuted: isGroupMuted,
    isScreenSharing: isGroupScreenSharing,
    showIncomingBanner: showGroupIncomingBanner,
  } = useGroupCallStore();
  const { startCall, acceptIncoming, rejectCall, hangUp } = useCall();
  const { joinGroupCall, leaveGroupCall, toggleMute, startScreenShare, stopScreenShare } = useGroupCall();
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showMembers, setShowMembers] = useState(true);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [showGroupInfoModal, setShowGroupInfoModal] = useState(false);
  const [showSharedMediaModal, setShowSharedMediaModal] = useState(false);
  const [showGroupSettingsModal, setShowGroupSettingsModal] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const activeGroup = groups.find((group) => group.id === activeGroupId);
  const groupRooms = activeGroupId ? (rooms[activeGroupId] || []) : [];
  const activeRoom = groupRooms.find((r) => r.id === activeRoomId);
  const isDmSceneVisible = !!mode && !!peer && !!targetGroupId && targetGroupId === activeGroupId;
  const isGroupSceneVisible = (activeCallGroupId && activeCallGroupId === activeGroupId)
    || (incomingCall && incomingCall.groupId === activeGroupId);
  const activeGroupSnapshot = activeCallGroupId
    ? ongoingCallsByGroup[activeCallGroupId] ?? {
        groupId: activeCallGroupId,
        groupName: activeCallGroupName,
        participants: activeGroupParticipants.length > 0 ? activeGroupParticipants : lastKnownParticipants,
      }
    : null;
  const externalActiveGroupSnapshot = activeGroupId
    ? Object.values(ongoingCallsByGroup).find((snapshot) => snapshot.groupId !== activeGroupId) ?? null
    : Object.values(ongoingCallsByGroup)[0] ?? null;

  const goToGroup = (groupId: string | null) => {
    if (!groupId) return;
    setActiveGroup(groupId);
    const targetRooms = rooms[groupId] || [];
    const firstTextRoom = targetRooms.find((room) => room.type !== "voice") ?? targetRooms[0] ?? null;
    if (firstTextRoom) {
      setActiveRoom(firstTextRoom.id);
    }
  };

  const closeCurrentChat = () => {
    setActiveRoom(null);
    setActiveGroup(null);
    setReplyTo(null);
    setShowMembers(false);
  };

  const handleHeaderCall = useCallback(() => {
    if (!activeGroupId || !activeGroup) return;

    if (activeGroup.is_dm) {
      const partner = activeGroup.dm_partner;
      if (!partner) return;
      startCall(
        {
          userId: partner.id,
          username: partner.nickname || partner.username,
          avatarUrl: partner.avatar_url ?? undefined,
        },
        activeGroupId,
      );
      return;
    }

    const voiceRoom = groupRooms.find((room) => room.type === "voice");
    const label = voiceRoom ? `${activeGroup.name} · ${voiceRoom.name}` : activeGroup.name;
    joinGroupCall(activeGroupId, label);
  }, [activeGroup, activeGroupId, groupRooms, joinGroupCall, startCall]);

  const formatDuration = (startedAt: number | null) => {
    if (!startedAt) return "";
    const total = Math.floor((Date.now() - startedAt) / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  useEffect(() => {
    if (!activeGroupId) {
      setMembers([]);
      return;
    }
    setLoadingMembers(true);
    groupsApi.getMembers(activeGroupId)
      .then(setMembers)
      .catch(() => {})
      .finally(() => setLoadingMembers(false));
  }, [activeGroupId]);

  useEffect(() => {
    useCallStore.getState().setShouldRenderInChat(!!targetGroupId && targetGroupId === activeGroupId);
    useGroupCallStore.getState().setActiveChatGroupId(activeGroupId);
    useGroupCallStore.getState().setShowIncomingBanner(
      !!incomingCall && incomingCall.groupId !== activeGroupId,
    );
  }, [activeGroupId, incomingCall, targetGroupId]);

  const roomMessages = activeRoomId ? (allMessages[activeRoomId] ?? []) : [];
  const recentMedia = useMemo(() => {
    const photos: Array<{ id: string; url: string; filename: string }> = [];
    for (let i = roomMessages.length - 1; i >= 0 && photos.length < 4; i--) {
      const msg = roomMessages[i];
      for (const att of msg.attachments ?? []) {
        if (att.content_type?.startsWith("image/") && photos.length < 4) {
          photos.push({ id: att.id, url: att.url, filename: att.filename });
        }
      }
    }
    return photos;
  }, [roomMessages]);

  const mediaRoomTargets = useMemo(
    () => groupRooms.filter((r) => r.type !== "voice").map((r) => ({ id: r.id, name: r.name })),
    [groupRooms],
  );

  const groupGradient = useMemo(() => {
    if (!activeGroup) return GROUP_GRADIENTS[0];
    const id = activeGroup.id;
    const n = id.charCodeAt(0) + id.charCodeAt(id.length - 1);
    return GROUP_GRADIENTS[n % GROUP_GRADIENTS.length];
  }, [activeGroup]);

  if (!activeGroupId) return <EmptyState type="group" />;
  if (!activeRoomId || !activeRoom) return <EmptyState type="room" />;
  const currentGroup = activeGroup!;

  const mentionUsers: MentionCandidate[] = (() => {
    const mappedMembers = members.map((member) => ({
      id: member.user.id,
      username: member.user.username,
      nickname: member.nickname || member.user.nickname || member.user.username,
      avatarUrl: member.user.avatar_url,
    }));

    if (mappedMembers.length > 0) return mappedMembers;

    const fallbacks: MentionCandidate[] = [];
    if (user) {
      fallbacks.push({
        id: user.id,
        username: user.username,
        nickname: user.nickname || user.username,
        avatarUrl: user.avatar_url,
      });
    }
    if (activeGroup?.is_dm && activeGroup.dm_partner) {
      fallbacks.push({
        id: activeGroup.dm_partner.id,
        username: activeGroup.dm_partner.username,
        nickname: activeGroup.dm_partner.nickname || activeGroup.dm_partner.username,
        avatarUrl: activeGroup.dm_partner.avatar_url,
      });
    }
    return fallbacks.filter((candidate, index, list) => list.findIndex((item) => item.id === candidate.id) === index);
  })();

  const participantCount = activeGroup?.member_count ?? members.length;
  const messageCountLabel = `${roomMessages.length} ${pluralize(roomMessages.length, ["сообщение", "сообщения", "сообщений"])}`;

  return (
    <div className="chat-area chat-area--steppe" style={{ background: "transparent" }}>
      <div className="chat-reference-header">
        {currentGroup.is_dm ? (
          <div 
            className="min-w-0 flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => setShowGroupSettingsModal(true)}
          >
            <Avatar src={currentGroup.icon_url || currentGroup.dm_partner?.avatar_url} name={currentGroup.dm_partner?.nickname || currentGroup.dm_partner?.username || currentGroup.name} size="sm" />
            <div className="min-w-0">
              <p className="chat-reference-header__title truncate">{currentGroup.dm_partner?.nickname || currentGroup.dm_partner?.username || currentGroup.name}</p>
              <p className="chat-reference-header__meta truncate" style={{ marginTop: 1 }}>Личные сообщения</p>
            </div>
          </div>
        ) : (
          <div className="min-w-0">
            <p className="chat-reference-header__title">Чат</p>
            <p className="chat-reference-header__meta truncate">
              {currentGroup.name}
              {activeRoom ? ` · #${activeRoom.name}` : ""}
            </p>
          </div>
        )}
        <div className="chat-reference-header__actions">
          <button
            type="button"
            className="chat-reference-header__icon"
            onClick={handleHeaderCall}
            title={currentGroup.is_dm ? "Позвонить" : "Групповой звонок"}
          >
            <Phone className="h-4 w-4" />
          </button>
          {!currentGroup.is_dm && (
            <button
              type="button"
              className="chat-reference-header__icon"
              onClick={() => setShowMembers((value) => !value)}
              title={showMembers ? "Скрыть детали" : "Показать детали"}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            className="chat-reference-header__icon chat-reference-header__icon--danger"
            onClick={closeCurrentChat}
            title="Закрыть чат"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="px-4 pt-3 motion-rise" style={{ "--motion-index": 0 } as CSSProperties}>
        {!isGroupSceneVisible && showGroupIncomingBanner && incomingCall && incomingCall.groupId !== activeGroupId && (
          <CallInlineBanner
            title={`Входящий звонок в ${incomingCall.groupName}`}
            subtitle={`${incomingCall.callerName || incomingCall.initiatorName || "Кто-то"} уже внутри. Откройте группу, чтобы ответить.`}
            onPrimary={() => goToGroup(incomingCall.groupId)}
            primaryLabel="Открыть группу"
            onDismiss={() => useGroupCallStore.getState().setShowIncomingBanner(false)}
          />
        )}

        {!isGroupSceneVisible && externalActiveGroupSnapshot && !incomingCall && (
          <CallInlineBanner
            title={`Идёт звонок: ${externalActiveGroupSnapshot.groupName}`}
            subtitle={`Сейчас в звонке ${externalActiveGroupSnapshot.participants.length} участников.`}
            tone="success"
            onPrimary={() => goToGroup(externalActiveGroupSnapshot.groupId)}
            primaryLabel="Перейти"
          />
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {isDmSceneVisible && peer && (
            <div className="px-4 pb-3 pt-2 motion-rise" style={{ "--motion-index": 1 } as CSSProperties}>
              <CallScene
                open
                title={peer.username}
                subtitle={
                  mode === "dm-outgoing"
                    ? "Ждём ответ собеседника. Вы можете пользоваться приложением параллельно."
                    : mode === "dm-incoming"
                      ? "Входящий звонок открыт прямо в чате."
                      : `Личный звонок активен${callStartedAt ? ` · ${formatDuration(callStartedAt)}` : ""}`
                }
                badge={mode === "dm-outgoing" ? "Исходящий звонок" : mode === "dm-incoming" ? "Входящий звонок" : "Звонок активен"}
                participants={dmParticipants}
                muted={mode === "dm-active" ? isMuted : undefined}
                onToggleMute={mode === "dm-active" ? useCallStore.getState().toggleMute : undefined}
                onAccept={mode === "dm-incoming" ? acceptIncoming : undefined}
                onDecline={mode === "dm-incoming" ? rejectCall : hangUp}
                miniLabel={mode === "dm-active" && callStartedAt ? formatDuration(callStartedAt) : undefined}
              />
            </div>
          )}

          {isGroupSceneVisible && (
            <div className="px-4 pb-3 pt-2 motion-rise" style={{ "--motion-index": 1 } as CSSProperties}>
              <CallScene
                open
                title={incomingCall?.groupId === activeGroupId ? incomingCall.groupName : activeRoomLabel || activeCallGroupName}
                subtitle={
                  incomingCall?.groupId === activeGroupId
                    ? `${incomingCall.callerName || incomingCall.initiatorName || "Кто-то"} уже начал групповой звонок.`
                    : `Групповой звонок активен${activeGroupSnapshot?.startedAt ? ` · ${formatDuration(activeGroupSnapshot.startedAt)}` : ""}`
                }
                badge={incomingCall?.groupId === activeGroupId ? "Входящий групповой звонок" : "Групповой звонок"}
                participants={
                  incomingCall?.groupId === activeGroupId
                    ? incomingCall.participants
                    : (activeGroupParticipants.length > 0 ? activeGroupParticipants : lastKnownParticipants)
                }
                isGroup
                muted={incomingCall?.groupId === activeGroupId ? undefined : isGroupMuted}
                screenSharing={incomingCall?.groupId === activeGroupId ? undefined : isGroupScreenSharing}
                localStream={incomingCall?.groupId === activeGroupId ? undefined : localStream}
                onToggleMute={incomingCall?.groupId === activeGroupId ? undefined : toggleMute}
                onToggleScreenShare={
                  incomingCall?.groupId === activeGroupId
                    ? undefined
                    : isGroupScreenSharing
                      ? stopScreenShare
                      : startScreenShare
                }
                onAccept={incomingCall?.groupId === activeGroupId ? (() => {
                  joinGroupCall(incomingCall.groupId, incomingCall.groupName);
                  useGroupCallStore.getState().dismissIncoming();
                }) : undefined}
                onDecline={incomingCall?.groupId === activeGroupId ? () => useGroupCallStore.getState().dismissIncoming() : leaveGroupCall}
                miniLabel={
                  incomingCall?.groupId === activeGroupId
                    ? `${incomingCall.participants.length} участников`
                    : `${(activeGroupParticipants.length > 0 ? activeGroupParticipants : lastKnownParticipants).length} участников`
                }
              />
            </div>
          )}

          <MessageList roomId={activeRoomId} onReply={setReplyTo} />
          <MessageInput
            roomId={activeRoomId}
            roomName={activeRoom.name}
            mentionUsers={mentionUsers}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
          />
        </div>

        {showMembers && !currentGroup.is_dm && (
          <div className="member-panel chat-reference-sidebar animate-slide-up motion-panel-enter motion-panel-enter--right flex-shrink-0 flex flex-col overflow-y-auto">
            <div className="chat-reference-card chat-reference-card--compact">
              <div className="flex items-center justify-between gap-3">
                <span className="chat-reference-card__title">Детали группы</span>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <div
                  className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl font-bold text-white"
                  style={{ background: currentGroup.icon_url ? undefined : groupGradient }}
                >
                  {currentGroup.icon_url
                    ? <img src={currentGroup.icon_url} alt={currentGroup.name} className="h-full w-full object-cover" />
                    : currentGroup.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="chat-reference-card__headline">{currentGroup.name}</p>
                  <p className="chat-reference-card__subtle">{messageCountLabel}</p>
                </div>
              </div>

              <div className="chat-reference-stats">
                <div>
                  <p className="chat-reference-card__label">Участники</p>
                  <p className="chat-reference-card__value">{participantCount}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGroupInfoModal(true)}
                className="chat-reference-card__primary"
              >
                Подробнее о группе
              </button>
            </div>

            <div className="chat-reference-card">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="chat-reference-card__title">Общие медиа</span>
                <button
                  type="button"
                  onClick={() => setShowSharedMediaModal(true)}
                  className="chat-reference-card__link"
                >
                  Недавнее
                </button>
              </div>

              <div className="chat-reference-media-grid">
                {recentMedia.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    className="chat-reference-media-grid__item"
                    onClick={() => setShowSharedMediaModal(true)}
                    title={photo.filename}
                  >
                    <img src={photo.url} alt={photo.filename} className="h-full w-full object-cover" />
                  </button>
                ))}
                {Array.from({ length: Math.max(0, 4 - recentMedia.length) }).map((_, index) => (
                  <div
                    key={`empty-media-${index}`}
                    className="chat-reference-media-grid__item chat-reference-media-grid__item--empty"
                  />
                ))}
                <div className="chat-reference-media-grid__item chat-reference-media-grid__item--file">
                  <FileText className="h-6 w-6" />
                </div>
                <button
                  type="button"
                  onClick={() => setShowSharedMediaModal(true)}
                  className="chat-reference-media-grid__item chat-reference-media-grid__item--add"
                  title="Открыть всю медиатеку"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>

              <div className="chat-reference-dots">
                <span className="chat-reference-dots__active" />
                <span />
              </div>
            </div>

            <div className="chat-reference-card chat-reference-card--participants">
              <h3 className="mb-3 chat-reference-card__title">Участники</h3>
              {loadingMembers ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--t3)" }} />
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {members.map((m) => (
                    <MemberRow
                      key={m.id}
                      member={m}
                      currentUserId={user?.id}
                      onOpenProfile={openPanel}
                      liveStatus={userStatuses[m.user_id]}
                    />
                  ))}
                  {members.length === 0 && (
                    <p className="py-6 text-center text-xs" style={{ color: "var(--t3)" }}>Участников пока нет</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeGroup && (
          <>
            <ChatInfoModal
              open={showGroupInfoModal}
              onClose={() => setShowGroupInfoModal(false)}
              group={activeGroup}
              roomTargets={mediaRoomTargets}
              onOpenMedia={() => { setShowGroupInfoModal(false); setShowSharedMediaModal(true); }}
              onOpenSettings={() => { setShowGroupInfoModal(false); setShowGroupSettingsModal(true); }}
              leaveLabel="Покинуть"
            />
            <SharedMediaModal
              open={showSharedMediaModal}
              onClose={() => setShowSharedMediaModal(false)}
              title={`Медиа · ${activeGroup.name}`}
              roomTargets={mediaRoomTargets}
              onBack={() => { setShowSharedMediaModal(false); setShowGroupInfoModal(true); }}
            />
            {currentGroup.is_dm ? (
              showGroupSettingsModal && (
                <DmInfoModal
                  groupId={currentGroup.id}
                  groupName={currentGroup.dm_partner?.nickname || currentGroup.dm_partner?.username || currentGroup.name}
                  groupIcon={currentGroup.icon_url || currentGroup.dm_partner?.avatar_url || null}
                  partnerStatus={((currentGroup.dm_partner?.id ? userStatuses[currentGroup.dm_partner.id] : null) ?? currentGroup.dm_partner?.status ?? "offline") as UserStatus}
                  onClose={() => setShowGroupSettingsModal(false)}
                  onDeleted={() => {
                    setShowGroupSettingsModal(false);
                    useChatStore.getState().removeGroup(currentGroup.id);
                    useChatStore.getState().setActiveGroup(null);
                    useChatStore.getState().setActiveRoom(null);
                  }}
                  onOpenMedia={() => {
                    setShowGroupSettingsModal(false);
                    setShowSharedMediaModal(true);
                  }}
                />
              )
            ) : (
              <GroupSettingsModal
                open={showGroupSettingsModal}
                onClose={() => setShowGroupSettingsModal(false)}
                group={activeGroup}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function MemberRow({
  member,
  currentUserId,
  onOpenProfile,
  liveStatus,
}: {
  member: GroupMember;
  currentUserId?: string;
  onOpenProfile?: (userId: string) => void;
  liveStatus?: string;
}) {
  const isSelf = member.user_id === currentUserId;
  const status = (liveStatus || member.user.status) as string;
  const isOffline = status === "offline" || status === "invisible";
  return (
    <div
      className="chat-reference-member-row"
      style={{ opacity: isOffline ? 0.7 : 1, cursor: isSelf ? "default" : "pointer" }}
      onClick={() => !isSelf && onOpenProfile?.(member.user_id)}
    >
      <div className="relative flex-shrink-0">
        <Avatar src={member.user.avatar_url} name={member.user.nickname} size="sm" />
        <div
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-[2px]"
          style={{
            background: STATUS_BG[status] ?? STATUS_BG.offline,
            borderColor: "rgba(15,17,26,0.9)",
          }}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate font-semibold" style={{ fontSize: 13, color: "var(--t1)" }}>
            {member.nickname || member.user.nickname}
          </span>
          {isSelf && (
            <span style={{ fontSize: 10, color: "var(--t3)", flexShrink: 0 }}>(Вы)</span>
          )}
          {ROLE_ICON[member.role]}
        </div>
        <p className="truncate" style={{ fontSize: 11, color: STATUS_BG[status] ?? "var(--t3)", marginTop: 1 }}>
          ({STATUS_LABEL_RU[status] ?? status ?? "Не в сети"})
        </p>
      </div>
    </div>
  );
}

function EmptyState({ type }: { type: "group" | "room" }) {
  if (type === "room") {
    return (
      <div className="chat-area chat-area--steppe flex items-center justify-center" style={{ background: "transparent" }}>
        <div className="chat-empty-card chat-empty-card--room flex max-w-[420px] flex-col items-center gap-4 px-6 text-center">
          <div className="chat-empty-card__icon flex h-16 w-16 items-center justify-center rounded-[22px]">
            <Hash className="w-7 h-7" strokeWidth={1.5} />
          </div>
          <div>
            <p className="chat-empty-card__title" style={{ fontSize: 19 }}>Выберите канал</p>
            <p className="chat-empty-card__text mt-2" style={{ fontSize: 14, lineHeight: 1.6 }}>
              Слева уже собраны группы и диалоги. Откройте нужную комнату, и чат появится здесь.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="chat-area chat-area--steppe flex flex-col items-center justify-center"
      style={{
        background: "transparent",
        padding: "32px 40px",
      }}
    >
      <div className="chat-empty-hero">
        <div className="chat-empty-hero__art motion-batyr-enter">
          <img src="/empty-state-batyr.png" alt="Batyr" className="chat-empty-hero__image" />
        </div>

        <div className="chat-empty-card chat-empty-card--hero text-center">
          <p className="chat-empty-card__title" style={{ fontSize: 22 }}>Выберите группу или диалог</p>
          <p className="chat-empty-card__text mt-3" style={{ fontSize: 15 }}>
            Откройте слева нужный чат, и сообщения появятся здесь.
          </p>
        </div>
      </div>
    </div>
  );
}

function pluralize(value: number, forms: [string, string, string]) {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}
