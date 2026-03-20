import { useState, useEffect, type CSSProperties } from "react";
import { Hash, Loader2, Crown, ShieldCheck, User } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { groupsApi } from "@/api/groups";
import { MessageList } from "@/components/chat/MessageList";
import { MessageInput } from "@/components/chat/MessageInput";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { Avatar } from "@/components/user/Avatar";
import type { Message, GroupMember } from "@/types/models";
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

export function ChatPage() {
  const { activeRoomId, activeGroupId, groups, rooms, setActiveGroup, setActiveRoom } = useChatStore();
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
  const { acceptIncoming, rejectCall, hangUp } = useCall();
  const { joinGroupCall, leaveGroupCall, toggleMute, startScreenShare, stopScreenShare } = useGroupCall();
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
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

  if (!activeGroupId) return <EmptyState type="group" />;
  if (!activeRoomId || !activeRoom) return <EmptyState type="room" />;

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

  const onlineMembers = members.filter((m) => m.user.status === "online");
  const offlineMembers = members.filter((m) => m.user.status !== "online");

  return (
    <div className="chat-area chat-area--steppe" style={{ background: "transparent" }}>
      <ChatHeader showMembers={showMembers} onToggleMembers={() => setShowMembers((v) => !v)} />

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

        {showMembers && (
          <div className="member-panel animate-slide-up motion-panel-enter motion-panel-enter--right">
            {loadingMembers ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--primary-light)", opacity: 0.7 }} />
              </div>
            ) : (
              <>
                {onlineMembers.length > 0 && (
                  <div>
                    <div className="member-section-label">В сети · {onlineMembers.length}</div>
                    {onlineMembers.map((m) => (
                      <MemberRow key={m.id} member={m} currentUserId={user?.id} onOpenProfile={openPanel} />
                    ))}
                  </div>
                )}
                {offlineMembers.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div className="member-section-label">Не в сети · {offlineMembers.length}</div>
                    {offlineMembers.map((m) => (
                      <MemberRow key={m.id} member={m} currentUserId={user?.id} offline onOpenProfile={openPanel} />
                    ))}
                  </div>
                )}
                {members.length === 0 && (
                  <p className="text-xs text-center py-8" style={{ color: "var(--t3)" }}>
                    Нет участников
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MemberRow({
  member,
  currentUserId,
  offline,
  onOpenProfile,
}: {
  member: GroupMember;
  currentUserId?: string;
  offline?: boolean;
  onOpenProfile?: (userId: string) => void;
}) {
  const isSelf = member.user_id === currentUserId;
  return (
    <div
      className="member-item"
      style={{ opacity: offline ? 0.45 : 1, cursor: isSelf ? "default" : "pointer" }}
      onClick={() => !isSelf && onOpenProfile?.(member.user_id)}
    >
      <div className="relative flex-shrink-0">
        <Avatar src={member.user.avatar_url} name={member.user.nickname} size="sm" />
        <div
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
          style={{
            background: STATUS_BG[member.user.status] ?? "var(--t3)",
            borderColor: "var(--sidebar)",
          }}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="font-medium truncate" style={{ fontSize: 13, color: "var(--t1)" }}>
            {member.user.nickname}
          </span>
          {member.user_id === currentUserId && (
            <span className="text-[9px]" style={{ color: "var(--t3)" }}>(вы)</span>
          )}
          {ROLE_ICON[member.role]}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ type }: { type: "group" | "room" }) {
  if (type === "room") {
    return (
      <div className="chat-area chat-area--steppe flex items-center justify-center" style={{ background: "transparent" }}>
        <div className="chat-empty-card chat-empty-card--room flex max-w-[420px] flex-col items-center gap-4 text-center px-6">
          <div className="chat-empty-card__icon w-16 h-16 rounded-[22px] flex items-center justify-center">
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
