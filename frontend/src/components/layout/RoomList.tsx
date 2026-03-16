import { useEffect, useState } from "react";
import { Hash, Volume2, Megaphone, Plus, Settings, ChevronDown, Mountain, Radio, Lock } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/utils/cn";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { roomsApi } from "@/api/messages";
import { Avatar } from "@/components/user/Avatar";
import { UserStatusModal } from "@/components/user/UserStatusModal";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { getApiError } from "@/api/client";
import { useGroupCall } from "@/hooks/useGroupCall";
import { useGroupCallStore } from "@/store/groupCallStore";
import type { Room } from "@/types/models";
import { OngoingCallBanner } from "@/components/call/OngoingCallBanner";
import { useCallStore } from "@/store/callStore";
import { useCall } from "@/hooks/useCall";
import { CallFooterStatus } from "@/components/call/CallFooterStatus";

/* Channel sidebar style — matches new navy theme */
const GLASS_LAYER2: React.CSSProperties = {
  background: "var(--sidebar, #0d1420)",
  borderRight: "1px solid rgba(255,255,255,0.05)",
};

const RoomIcon = ({ type, active }: { type: string; active?: boolean }) => {
  const color = active ? "rgba(129,140,248,0.9)" : "rgba(255,255,255,0.35)";
  if (type === "voice") return <Volume2 className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} style={{ color }} />;
  if (type === "announcement") return <Megaphone className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} style={{ color }} />;
  return <Hash className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} style={{ color }} />;
};

export function RoomList() {
  const {
    activeGroupId, activeRoomId, groups, rooms,
    setActiveRoom, setRooms, addRoom,
  } = useChatStore();
  const { user } = useAuthStore();
  const { joinGroupCall, leaveGroupCall } = useGroupCall();
  const { groupId: activeCallGroupId, ongoingCallsByGroup } = useGroupCallStore();
  const [showUserModal, setShowUserModal] = useState(false);
  const [createModal, setCreateModal] = useState<"text" | "voice" | null>(null);
  const [newRoomName, setNewRoomName] = useState("");
  const [creating, setCreating] = useState(false);

  const activeGroup = groups.find((g) => g.id === activeGroupId);
  const groupRooms = activeGroupId ? (rooms[activeGroupId] || []) : [];
  const textRooms = groupRooms.filter((r) => r.type === "text" || r.type === "announcement");
  const voiceRooms = groupRooms.filter((r) => r.type === "voice");
  const ongoingSnapshot = activeGroupId ? ongoingCallsByGroup[activeGroupId] ?? null : null;

  useEffect(() => {
    if (!activeGroupId) return;
    roomsApi.getRooms(activeGroupId).then((data) => {
      setRooms(activeGroupId, Array.isArray(data) ? data : []);
    }).catch(() => {});
  }, [activeGroupId, setRooms]);

  const handleCreateRoom = async () => {
    if (!activeGroupId || !newRoomName.trim() || !createModal) return;
    setCreating(true);
    try {
      const room = await roomsApi.createRoom(activeGroupId, {
        name: newRoomName.trim().toLowerCase().replace(/\s+/g, "-"),
        type: createModal,
      });
      addRoom(activeGroupId, room);
      setCreateModal(null);
      setNewRoomName("");
      toast.success(`Канал #${room.name} создан`);
    } catch (e) {
      toast.error(getApiError(e));
    } finally {
      setCreating(false);
    }
  };

  if (!activeGroupId) {
    return (
      <div className="w-72 flex flex-col" style={GLASS_LAYER2}>
        <div className="px-4 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <h2 className="font-heading font-extrabold" style={{ color: "rgba(255,255,255,0.85)" }}>Главная</h2>
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <Mountain className="w-8 h-8 mb-3" strokeWidth={1} style={{ color: "rgba(255,255,255,0.2)" }} />
            <p className="text-sm font-semibold" style={{ color: "rgba(255,255,255,0.3)" }}>
              Выберите группу на боковой панели
            </p>
          </div>
        </div>
        <UserFooter user={user} onOpenModal={() => setShowUserModal(true)} />
        <UserStatusModal open={showUserModal} onClose={() => setShowUserModal(false)} />
      </div>
    );
  }

  return (
    <>
      <div className="w-72 flex flex-col flex-shrink-0" style={GLASS_LAYER2}>
        {/* Group header */}
        <div className="px-5 py-4 flex items-center justify-between cursor-pointer group"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.025)"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "transparent"}>
          <h2 className="font-heading font-extrabold truncate" style={{ color: "rgba(255,255,255,0.9)", fontSize: 16 }}>{activeGroup?.name}</h2>
          <ChevronDown className="w-4 h-4 flex-shrink-0 transition-transform group-hover:rotate-180 duration-200"
            strokeWidth={1.5} style={{ color: "rgba(255,255,255,0.35)" }} />
        </div>

        {/* Channels */}
        <div className="flex-1 overflow-y-auto py-2 px-2 scrollbar-hide">
          <RoomSection
            title="Текстовые каналы"
            rooms={textRooms}
            activeRoomId={activeRoomId}
            onSelect={setActiveRoom}
            onAdd={() => setCreateModal("text")}
          />
          <RoomSection
            title="Голосовые каналы"
            rooms={voiceRooms}
            activeRoomId={null}
            onSelect={(roomId) => {
              const room = voiceRooms.find((r) => r.id === roomId);
              if (!room || !activeGroupId || !activeGroup) return;
              const isCurrent = activeCallGroupId === activeGroupId;
              if (isCurrent) {
                leaveGroupCall();
              } else {
                joinGroupCall(activeGroupId, `${activeGroup.name} · ${room.name}`);
              }
            }}
            onAdd={() => setCreateModal("voice")}
            isVoice
            inCall={activeCallGroupId === activeGroupId}
            hasOngoingCall={!!ongoingSnapshot}
          />

          {ongoingSnapshot && (
            <div className="px-2 pb-3">
              <OngoingCallBanner
                snapshot={ongoingSnapshot}
                compact
                active={activeCallGroupId === activeGroupId}
                onJoin={() => {
                  if (!activeGroupId || !activeGroup) return;
                  const voiceRoom = voiceRooms[0];
                  const label = voiceRoom ? `${activeGroup.name} · ${voiceRoom.name}` : activeGroup.name;
                  joinGroupCall(activeGroupId, label);
                }}
              />
            </div>
          )}

          {groupRooms.length === 0 && (
            <div className="px-4 py-6 text-center">
              <Radio className="w-6 h-6 mb-2" strokeWidth={1} style={{ color: "rgba(255,255,255,0.2)" }} />
              <p className="text-xs font-semibold mb-3" style={{ color: "rgba(255,255,255,0.3)" }}>
                Каналов пока нет
              </p>
              <button
                onClick={() => setCreateModal("text")}
                className="text-xs font-bold flex items-center gap-1 mx-auto px-3 py-1.5 rounded-lg transition-all"
                style={{ color: "rgba(129,140,248,0.9)", background: "rgba(129,140,248,0.1)", border: "1px solid rgba(129,140,248,0.2)" }}
              >
                <Plus className="w-3 h-3" /> Создать канал
              </button>
            </div>
          )}
        </div>

        <UserFooter user={user} onOpenModal={() => setShowUserModal(true)} />
        <UserStatusModal open={showUserModal} onClose={() => setShowUserModal(false)} />
      </div>

      {/* Create room modal */}
      <Modal
        open={createModal !== null}
        onClose={() => { setCreateModal(null); setNewRoomName(""); }}
        title={createModal === "voice" ? "Голосовой канал" : "Текстовый канал"}
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Название канала"
            placeholder={createModal === "voice" ? "голосовой" : "общий"}
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreateRoom()}
            autoFocus
          />
          <div className="flex gap-3">
            <Button variant="secondary" fullWidth onClick={() => { setCreateModal(null); setNewRoomName(""); }}>
              Отмена
            </Button>
            <Button fullWidth loading={creating} disabled={!newRoomName.trim()} onClick={handleCreateRoom}>
              Создать
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function RoomSection({ title, rooms, activeRoomId, onSelect, onAdd, isVoice, inCall, hasOngoingCall }: {
  title: string;
  rooms: Room[];
  activeRoomId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  isVoice?: boolean;
  inCall?: boolean;
  hasOngoingCall?: boolean;
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center px-4 mb-2 pt-1 group/sec">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] flex-1 truncate"
          style={{ color: "rgba(255,255,255,0.32)" }}>
          {title}
        </span>
        <button
          onClick={onAdd}
          title="Добавить канал"
          className="opacity-0 group-hover/sec:opacity-100 transition-all duration-150 p-0.5 rounded"
          style={{ color: "rgba(255,255,255,0.4)" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.8)"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)"}
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      </div>
      {rooms.map((room) => {
        const isActive = isVoice ? inCall : activeRoomId === room.id;
        return (
          <button
            key={room.id}
            onClick={() => onSelect(room.id)}
            title={isVoice ? (inCall ? "Покинуть голосовой канал" : "Войти в голосовой канал") : undefined}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-3 transition-all duration-150 relative"
            style={{
              background: isVoice && inCall ? "rgba(16,185,129,0.12)" : isActive ? "rgba(99,102,241,0.15)" : "transparent",
              color: isVoice && inCall ? "rgba(52,211,153,0.95)" : isActive ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.5)",
              border: isVoice && inCall ? "1px solid rgba(16,185,129,0.25)" : "1px solid transparent",
              marginBottom: 3,
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.85)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)";
              }
            }}
          >
            <RoomIcon type={room.type} active={!!isActive} />
            <span className="truncate flex-1 text-left font-medium" style={{ fontSize: 15 }}>{room.name}</span>
            {isVoice && (inCall || hasOngoingCall) && (
              <span style={{ fontSize: 10, fontWeight: 700, color: inCall ? "#34D399" : "#93C5FD", letterSpacing: "0.05em" }}>
                {inCall ? "В ЭФИРЕ" : "JOIN"}
              </span>
            )}
            {room.is_private && <Lock className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.5} style={{ color: "rgba(255,255,255,0.25)" }} />}
          </button>
        );
      })}
    </div>
  );
}

import { Mic2, Headphones } from "lucide-react";

function UserFooter({
  user,
  onOpenModal,
}: {
  user: import("@/types/models").UserPrivate | null;
  onOpenModal: () => void;
}) {
  if (!user) return null;
  const { setActiveGroup, setActiveRoom, rooms } = useChatStore();
  const { mode, peer, targetGroupId, callStartedAt, isMuted, showIncomingBanner } = useCallStore();
  const {
    groupId: activeGroupCallId,
    groupName: activeGroupCallName,
    participants: groupParticipants,
    lastKnownParticipants,
    incomingCall,
    isMuted: isGroupMuted,
    ongoingCallsByGroup,
  } = useGroupCallStore();
  const { acceptIncoming, rejectCall, hangUp } = useCall();
  const { joinGroupCall, leaveGroupCall, toggleMute } = useGroupCall();

  const STATUS_LABEL: Record<string, string> = {
    online: "Online", busy: "Busy", invisible: "Invisible", offline: "Offline",
  };
  const STATUS_COLOR: Record<string, string> = {
    online: "#34D399", busy: "#F87171", invisible: "#4A6FA5", offline: "#4A6FA5",
  };
  const statusColor = STATUS_COLOR[user.status] || "#4A6FA5";
  const statusLabel = STATUS_LABEL[user.status] || "Online";
  const activeGroupSnapshot = activeGroupCallId
    ? ongoingCallsByGroup[activeGroupCallId] ?? {
      groupId: activeGroupCallId,
      groupName: activeGroupCallName,
      participants: groupParticipants.length > 0 ? groupParticipants : lastKnownParticipants,
    }
    : null;

  const navigateToGroup = (groupId: string | null) => {
    if (!groupId) return;
    setActiveGroup(groupId);
    const targetRooms = rooms[groupId] || [];
    const firstTextRoom = targetRooms.find((room) => room.type !== "voice") ?? targetRooms[0] ?? null;
    if (firstTextRoom) setActiveRoom(firstTextRoom.id);
  };

  const formatDuration = (startedAt: number | null | undefined) => {
    if (!startedAt) return "";
    const total = Math.floor((Date.now() - startedAt) / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className="flex flex-col gap-2 px-4 py-3"
      style={{
        borderTop: "1px solid rgba(255,255,255,0.05)",
        background: "rgba(5,9,18,0.95)",
      }}
    >
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenModal}
          className="flex items-center gap-2.5 flex-1 min-w-0 rounded-xl py-1 px-1 transition-all"
          style={{ background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "transparent"}
        >
          <div className="relative flex-shrink-0">
            <Avatar src={user.avatar_url} name={user.nickname} size="md" />
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
              style={{ background: statusColor, borderColor: "#0d1117" }}
            />
          </div>
          <div className="min-w-0 flex-1 text-left">
            <p className="font-bold truncate" style={{ fontSize: 14, color: "rgba(255,255,255,0.9)" }}>
              {user.nickname}
            </p>
            <p className="text-xs font-medium" style={{ color: statusColor }}>
              {statusLabel}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 flex-shrink-0">
          {[
            { icon: <Mic2 className="w-4 h-4" strokeWidth={1.5} />, title: "Микрофон" },
            { icon: <Headphones className="w-4 h-4" strokeWidth={1.5} />, title: "Звук" },
            { icon: <Settings className="w-4 h-4" strokeWidth={1.5} />, title: "Настройки" },
          ].map(({ icon, title }) => (
            <button
              key={title}
              title={title}
              onClick={title === "Настройки" ? onOpenModal : undefined}
              className="w-8 h-8 flex items-center justify-center rounded-xl transition-all"
              style={{ color: "rgba(255,255,255,0.4)" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.9)";
                (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.07)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)";
                (e.currentTarget as HTMLElement).style.background = "transparent";
              }}
            >
              {icon}
            </button>
          ))}
        </div>
      </div>

      {mode && peer && (
        <CallFooterStatus
          title={peer.username}
          subtitle={
            mode === "dm-active"
              ? `Личный звонок${callStartedAt ? ` · ${formatDuration(callStartedAt)}` : ""}`
              : mode === "dm-incoming" && showIncomingBanner
                ? "Входящий звонок в другом чате"
                : "Личный звонок в фоне"
          }
          participants={[{ userId: user.id, username: user.nickname || user.username, avatarUrl: user.avatar_url ?? undefined }, ...useCallStore.getState().participants]}
          active={mode === "dm-active"}
          muted={isMuted}
          incoming={mode === "dm-incoming"}
          onReturn={() => navigateToGroup(targetGroupId)}
          onHangUp={mode === "dm-incoming" ? rejectCall : hangUp}
          onToggleMute={mode === "dm-active" ? useCallStore.getState().toggleMute : undefined}
          onAccept={mode === "dm-incoming" ? (() => {
            navigateToGroup(targetGroupId);
            acceptIncoming();
          }) : undefined}
        />
      )}

      {!mode && incomingCall && (
        <CallFooterStatus
          title={incomingCall.groupName}
          subtitle="Входящий групповой звонок"
          participants={incomingCall.participants}
          incoming
          onReturn={() => navigateToGroup(incomingCall.groupId)}
          onHangUp={() => useGroupCallStore.getState().dismissIncoming()}
          onAccept={() => {
            navigateToGroup(incomingCall.groupId);
            joinGroupCall(incomingCall.groupId, incomingCall.groupName);
            useGroupCallStore.getState().dismissIncoming();
          }}
        />
      )}

      {!mode && !incomingCall && activeGroupSnapshot && (
        <CallFooterStatus
          title={activeGroupCallName}
          subtitle={`Групповой звонок${activeGroupSnapshot.startedAt ? ` · ${formatDuration(activeGroupSnapshot.startedAt)}` : ""}`}
          participants={activeGroupSnapshot.participants}
          active
          muted={isGroupMuted}
          onReturn={() => navigateToGroup(activeGroupCallId)}
          onHangUp={leaveGroupCall}
          onToggleMute={toggleMute}
        />
      )}
    </div>
  );
}
