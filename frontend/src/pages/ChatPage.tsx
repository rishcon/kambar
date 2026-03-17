import { useState, useEffect } from "react";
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
  owner:     <Crown className="w-3 h-3" style={{ color: "var(--gold)" }} />,
  admin:     <ShieldCheck className="w-3 h-3" style={{ color: "var(--danger)" }} />,
  moderator: <ShieldCheck className="w-3 h-3" style={{ color: "var(--cyan)" }} />,
  member:    <User className="w-3 h-3" style={{ color: "var(--t3)" }} />,
};

const STATUS_BG: Record<string, string> = {
  online:    "#34D399",
  busy:      "#F87171",
  idle:      "#FBBF24",
  invisible: "#495070",
  offline:   "#495070",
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
    incomingCall,
    ongoingCallsByGroup,
    isMuted: isGroupMuted,
    showIncomingBanner: showGroupIncomingBanner,
  } = useGroupCallStore();
  const { acceptIncoming, rejectCall, hangUp } = useCall();
  const { joinGroupCall, leaveGroupCall, toggleMute } = useGroupCall();
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const activeGroup = groups.find((group) => group.id === activeGroupId);
  const groupRooms  = activeGroupId ? (rooms[activeGroupId] || []) : [];
  const activeRoom  = groupRooms.find((r) => r.id === activeRoomId);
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

  const onlineMembers  = members.filter((m) => m.user.status === "online");
  const offlineMembers = members.filter((m) => m.user.status !== "online");

  return (
    <div className="chat-area" style={{ background: "transparent" }}>
      <ChatHeader showMembers={showMembers} onToggleMembers={() => setShowMembers((v) => !v)} />

      <div className="px-4 pt-3">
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
            subtitle={`Сейчас в звонке ${externalActiveGroupSnapshot.participants.length} участник${externalActiveGroupSnapshot.participants.length === 1 ? "" : externalActiveGroupSnapshot.participants.length < 5 ? "а" : "ов"}.`}
            tone="success"
            onPrimary={() => goToGroup(externalActiveGroupSnapshot.groupId)}
            primaryLabel="Перейти"
          />
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Messages area */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {isDmSceneVisible && peer && (
            <div className="px-4 pb-3 pt-2">
              <CallScene
                open
                title={peer.username}
                subtitle={
                  mode === "dm-outgoing"
                    ? "Ждём ответ собеседника. Вы можете продолжать пользоваться приложением параллельно."
                    : mode === "dm-incoming"
                      ? "Входящий звонок открыт прямо в чате. Ответ можно принять здесь, не блокируя весь интерфейс."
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
            <div className="px-4 pb-3 pt-2">
              <CallScene
                open
                title={incomingCall?.groupId === activeGroupId ? incomingCall.groupName : activeRoomLabel || activeCallGroupName}
                subtitle={
                  incomingCall?.groupId === activeGroupId
                    ? `${incomingCall.callerName || incomingCall.initiatorName || "Кто-то"} уже начал групповой звонок. Можно ответить прямо в этой группе.`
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
                onToggleMute={incomingCall?.groupId === activeGroupId ? undefined : toggleMute}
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

        {/* Members panel */}
        {showMembers && (
          <div className="member-panel animate-slide-up" style={{
            background: "rgba(18,18,20,0.80)",
            backdropFilter: "blur(28px)",
            WebkitBackdropFilter: "blur(28px)",
            borderLeft: "1px solid rgba(255,255,255,0.06)",
          }}>
            {loadingMembers ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--purple-light)", opacity: 0.7 }} />
              </div>
            ) : (
              <>
                {onlineMembers.length > 0 && (
                  <div>
                    <div className="member-section-label">
                      В сети — {onlineMembers.length}
                    </div>
                    {onlineMembers.map((m) => (
                      <MemberRow key={m.id} member={m} currentUserId={user?.id} onOpenProfile={openPanel} />
                    ))}
                  </div>
                )}
                {offlineMembers.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div className="member-section-label">
                      Не в сети — {offlineMembers.length}
                    </div>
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
          <span
            className="font-medium truncate"
            style={{ fontSize: 13, color: "var(--t1)" }}>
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
      <div className="chat-area flex items-center justify-center" style={{ background: "transparent" }}>
        <div className="flex max-w-[420px] flex-col items-center gap-4 text-center px-6">
          <div
            className="w-16 h-16 rounded-[22px] flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(99,230,255,0.22)", backdropFilter: "blur(18px)", boxShadow: "0 0 30px rgba(87,223,255,0.12)" }}>
            <Hash className="w-7 h-7" strokeWidth={1.5} style={{ color: "rgba(129,140,248,0.6)" }} />
          </div>
          <div>
            <p className="font-semibold" style={{ fontSize: 19, color: "var(--t1)" }}>Выберите канал</p>
            <p className="mt-2" style={{ fontSize: 14, color: "var(--t2)", lineHeight: 1.6 }}>
              Слева уже собраны группы и диалоги. Откройте нужную комнату, и чат появится здесь.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="chat-area flex flex-col items-center justify-center"
      style={{
        background: "transparent",
        padding: "60px 80px",
      }}
    >
      <div className="text-center">
        <div
          className="mx-auto mb-5 h-[1px] w-28"
          style={{ background: "linear-gradient(90deg, transparent, rgba(86,228,255,0.4), transparent)" }}
        />
        <p style={{ fontSize: 15, color: "var(--t2)", fontWeight: 600 }}>
          Выберите группу или диалог слева
        </p>
        <p className="mt-2" style={{ fontSize: 13, color: "var(--t3)" }}>
          Когда откроете чат, сообщения появятся здесь
        </p>
      </div>
    </div>
  );
}
