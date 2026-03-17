import { useState, useEffect, useCallback } from "react";
import {
  Hash, Users, Settings, Search, Phone, Video,
  X, Bell, BellOff, VolumeX, Volume2, Trash2, AlertTriangle, Paperclip,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { ChatInfoModal } from "@/components/chat/ChatInfoModal";
import { GroupSettingsModal } from "@/components/layout/GroupSettingsModal";
import { SharedMediaModal } from "@/components/chat/SharedMediaModal";
import { Avatar } from "@/components/user/Avatar";
import { groupsApi } from "@/api/groups";
import type { UserStatus } from "@/types/models";
import { OngoingCallBanner } from "@/components/call/OngoingCallBanner";
import { useGroupCall, useGroupCallPresence } from "@/hooks/useGroupCall";
import { useGroupCallStore } from "@/store/groupCallStore";
import { useCall } from "@/hooks/useCall";

interface ChatHeaderProps {
  showMembers: boolean;
  onToggleMembers: () => void;
}

const STATUS_COLOR: Record<string, string> = {
  online: "#3fcf8e",
  busy: "#f16b6b",
  idle: "#f5a623",
  invisible: "#465a78",
  offline:   "#465a78",
};
const STATUS_LABEL: Record<string, string> = {
  online: "В сети",
  busy: "Занят",
  idle: "Отошёл",
  invisible: "Невидимка",
  offline: "Не в сети",
};

export function ChatHeader({ showMembers, onToggleMembers }: ChatHeaderProps) {
  const { activeGroupId, activeRoomId, groups, rooms, removeGroup, setActiveGroup, setActiveRoom, userStatuses } = useChatStore();
  const { user } = useAuthStore();
  const { startCall } = useCall();
  const { joinGroupCall } = useGroupCall();
  const activeCallGroupId = useGroupCallStore((s) => s.groupId);
  const ongoingCallsByGroup = useGroupCallStore((s) => s.ongoingCallsByGroup);
  const [showInfo, setShowInfo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDmInfo, setShowDmInfo]     = useState(false);
  const [showMedia, setShowMedia]       = useState(false);
  const [showCompactMedia, setShowCompactMedia] = useState(false);
  const [mediaTab, setMediaTab]         = useState<"all" | "media" | "photo" | "video" | "file">("all");
  const [partnerStatus, setPartnerStatus] = useState<UserStatus>("offline");
  const [partnerId, setPartnerId] = useState<string | undefined>();

  const activeGroup = groups.find((g) => g.id === activeGroupId);
  const groupRooms  = activeGroupId ? (rooms[activeGroupId] || []) : [];
  const activeRoom  = groupRooms.find((r) => r.id === activeRoomId);
  const ongoingSnapshot = activeGroupId ? ongoingCallsByGroup[activeGroupId] ?? null : null;
  const mediaRoomTargets = groupRooms
    .filter((room) => room.type !== "voice")
    .map((room) => ({ id: room.id, name: room.name }));
  const openMedia = (tab: "all" | "media" | "photo" | "video" | "file" = "all") => {
    setMediaTab(tab);
    setShowCompactMedia(tab !== "all" && tab !== "media");
    setShowMedia(true);
  };

  const isDm = !!activeGroup?.is_dm;
  useGroupCallPresence(activeGroupId);

  // Resolve partner's real-time status: prefer store (updated via WS), fall back to initial API value
  const resolvedPartnerStatus: UserStatus = (partnerId && userStatuses[partnerId])
    ? (userStatuses[partnerId] as UserStatus)
    : partnerStatus;

  const closeCurrentChat = useCallback(() => {
    setActiveGroup(null);
    setActiveRoom(null);
  }, [setActiveGroup, setActiveRoom]);

  const handleDmCall = useCallback(() => {
    if (!activeGroupId || !partnerId) {
      toast.error("Собеседник ещё не определён");
      return;
    }
    startCall(
      {
        userId: partnerId,
        username: activeGroup?.name || "Unknown",
        avatarUrl: activeGroup?.icon_url ?? undefined,
      },
      activeGroupId,
    );
  }, [activeGroup?.icon_url, activeGroup?.name, activeGroupId, partnerId, startCall]);

  const handleGroupCall = useCallback(() => {
    if (!activeGroupId || !activeGroup) return;
    const voiceRoom = groupRooms.find((room) => room.type === "voice");
    const label = voiceRoom ? `${activeGroup.name} · ${voiceRoom.name}` : activeGroup.name;
    joinGroupCall(activeGroupId, label);
  }, [activeGroup, activeGroupId, groupRooms, joinGroupCall]);

  useEffect(() => {
    if (!isDm || !activeGroupId || !user) return;
    setPartnerStatus("offline");
    setPartnerId(undefined);
    groupsApi.getMembers(activeGroupId)
      .then((members) => {
        const partner = members.find((m) => m.user_id !== user.id);
        if (partner) {
          setPartnerStatus(partner.user.status as UserStatus);
          setPartnerId(partner.user_id);
        }
      })
      .catch(() => {});
  }, [isDm, activeGroupId, user]);

  if (!activeGroup) return null;

  /* ── DM HEADER ── */
  if (isDm) {
    return (
      <>
        <div
          className="chat-header cursor-pointer group"
          onClick={() => setShowInfo(true)}
          style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
          title="Открыть информацию и медиа"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex-shrink-0">
              <Avatar src={activeGroup.icon_url} name={activeGroup.name} size="md" status={resolvedPartnerStatus} />
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate leading-tight"
                style={{ fontSize: 14, color: "var(--t1)", fontFamily: "var(--font-display)" }}>
                {activeGroup.name}
              </p>
              <p className="text-xs font-medium leading-tight" style={{ color: STATUS_COLOR[resolvedPartnerStatus] }}>
                {STATUS_LABEL[resolvedPartnerStatus]}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 ml-1 opacity-0 group-hover:opacity-40 transition-opacity flex-shrink-0"
              style={{ color: "var(--t3)" }} />
          </div>

          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            <HBtn onClick={handleDmCall} title="Позвонить">
              <Phone className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={() => toast.info("Поиск — скоро")} title="Поиск">
              <Search className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={() => setShowDmInfo(true)} title="Участники">
              <Users className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={() => setShowDmInfo(true)} title="Настройки">
              <Settings className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={closeCurrentChat} title="Закрыть чат">
              <X className="w-[17px] h-[17px]" />
            </HBtn>
          </div>
        </div>

        {showDmInfo && (
          <DmInfoModal
            groupId={activeGroup.id}
            groupName={activeGroup.name}
            groupIcon={activeGroup.icon_url}
            partnerStatus={resolvedPartnerStatus}
            onClose={() => setShowDmInfo(false)}
            onDeleted={() => {
              setShowDmInfo(false);
              removeGroup(activeGroup.id);
              setActiveGroup(null);
              setActiveRoom(null);
            }}
            onOpenMedia={() => openMedia("all")}
          />
        )}
        <ChatInfoModal
          open={showInfo}
          onClose={() => setShowInfo(false)}
          group={activeGroup}
          roomTargets={mediaRoomTargets}
          partnerStatus={resolvedPartnerStatus}
          onOpenMedia={(tab) => {
            setShowInfo(false);
            openMedia(tab ?? "all");
          }}
          onOpenSettings={() => {
            setShowInfo(false);
            setShowDmInfo(true);
          }}
          onLeave={() => {
            setShowInfo(false);
            setShowDmInfo(true);
          }}
          leaveLabel="Покинуть"
        />
        <SharedMediaModal
          open={showMedia}
          onClose={() => setShowMedia(false)}
          title={`Медиа и файлы · ${activeGroup.name}`}
          roomTargets={mediaRoomTargets}
          initialTab={mediaTab}
          compactMode={showCompactMedia}
          onBack={() => {
            setShowMedia(false);
            setShowInfo(true);
          }}
        />
      </>
    );
  }

  /* ── GROUP HEADER ── */
  const gradients = [
    "linear-gradient(135deg,#818CF8,#38BDF8)",
    "linear-gradient(135deg,#F472B6,#818CF8)",
    "linear-gradient(135deg,#34D399,#38BDF8)",
    "linear-gradient(135deg,#FCD34D,#F97316)",
    "linear-gradient(135deg,#10B981,#06B6D4)",
    "linear-gradient(135deg,#A78BFA,#EC4899)",
    "linear-gradient(135deg,#F97316,#EAB308)",
    "linear-gradient(135deg,#67E8F9,#818CF8)",
  ];
  const groupGradient = (() => {
    const id = activeGroup.id;
    const n = id.charCodeAt(0) + id.charCodeAt(id.length - 1);
    return gradients[n % gradients.length];
  })();

  return (
    <>
      <div className="flex flex-col">
        <div className="chat-header">
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            className="flex items-center gap-2.5 min-w-0 text-left"
            title="Открыть информацию и медиа"
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs text-white flex-shrink-0 overflow-hidden"
              style={{ background: activeGroup.icon_url ? undefined : groupGradient }}>
              {activeGroup.icon_url
                ? <img src={activeGroup.icon_url} alt={activeGroup.name} className="w-full h-full object-cover" />
                : activeGroup.name.slice(0, 2).toUpperCase()}
            </div>
            <span className="font-bold truncate hidden sm:block"
              style={{ fontSize: 14, color: "var(--t1)", fontFamily: "var(--font-display)", maxWidth: 120 }}>
              {activeGroup.name}
            </span>
            {activeRoom && (
              <>
                <span className="w-px h-3.5 flex-shrink-0" style={{ background: "var(--divider)" }} />
                <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(124,131,245,0.14)" }}>
                  <Hash className="w-3 h-3" style={{ color: "var(--purple-light)" }} />
                </div>
                <span className="font-semibold truncate"
                  style={{ fontSize: 14, color: "var(--t1)", fontFamily: "var(--font-display)" }}>
                  {activeRoom.name}
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-0.5">
            <HBtn onClick={handleGroupCall} title="Групповой звонок">
              <Phone className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={() => toast.info("Поиск — скоро")} title="Поиск">
              <Search className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={onToggleMembers} title="Участники" active={showMembers}>
              <Users className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={() => setShowSettings(true)} title="Настройки">
              <Settings className="w-[17px] h-[17px]" />
            </HBtn>
            <HBtn onClick={closeCurrentChat} title="Закрыть чат">
              <X className="w-[17px] h-[17px]" />
            </HBtn>
          </div>
        </div>

        {ongoingSnapshot && (
          <div className="px-4 pb-3 pt-1">
            <OngoingCallBanner
              snapshot={ongoingSnapshot}
              compact
              active={activeCallGroupId === activeGroupId}
              onJoin={() => {
                if (!activeGroupId) return;
                const voiceRoom = groupRooms.find((r) => r.type === "voice");
                const label = voiceRoom
                  ? `${activeGroup.name} · ${voiceRoom.name}`
                  : activeGroup.name;
                joinGroupCall(activeGroupId, label);
              }}
            />
          </div>
        )}
      </div>

      <ChatInfoModal
        open={showInfo}
        onClose={() => setShowInfo(false)}
        group={activeGroup}
        roomTargets={mediaRoomTargets}
        onOpenMedia={(tab) => {
          setShowInfo(false);
          openMedia(tab ?? "all");
        }}
        onOpenSettings={() => {
          setShowInfo(false);
          setShowSettings(true);
        }}
        leaveLabel="Покинуть"
      />
      <GroupSettingsModal open={showSettings} onClose={() => setShowSettings(false)} group={activeGroup} />
      <SharedMediaModal
        open={showMedia}
        onClose={() => setShowMedia(false)}
        title={`Медиа и файлы · ${activeGroup.name}`}
        roomTargets={mediaRoomTargets}
        initialTab={mediaTab}
        compactMode={showCompactMedia}
        onBack={() => {
          setShowMedia(false);
          setShowInfo(true);
        }}
      />
    </>
  );
}

/* ─────────────────────────────────────────────
   DM Info Modal
───────────────────────────────────────────── */
function DmInfoModal({
  groupId,
  groupName,
  groupIcon,
  partnerStatus,
  onClose,
  onDeleted,
  onOpenMedia,
}: {
  groupId: string;
  groupName: string;
  groupIcon: string | null;
  partnerStatus: UserStatus;
  onClose: () => void;
  onDeleted: () => void;
  onOpenMedia: () => void;
}) {
  const [muted, setMuted]                 = useState(false);
  const [notifOff, setNotifOff]           = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<"me" | "both" | null>(null);
  const [loading, setLoading]             = useState(false);

  const handleDeleteForMe = useCallback(async () => {
    setLoading(true);
    try {
      await groupsApi.leaveGroup(groupId);
      toast.success("Диалог удалён у вас");
      onDeleted();
    } catch {
      toast.error("е удалось удалить диалог");
    } finally {
      setLoading(false);
    }
  }, [groupId, onDeleted]);

  const handleDeleteForBoth = useCallback(async () => {
    setLoading(true);
    try {
      await groupsApi.deleteGroup(groupId);
      toast.success("Диалог удалён у обоих");
      onDeleted();
    } catch {
      toast.error("е удалось удалить диалог");
    } finally {
      setLoading(false);
    }
  }, [groupId, onDeleted]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box modal-box-sm animate-scale-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>

        {/* Close */}
        <button onClick={onClose} className="absolute top-4 right-4 btn-icon z-10"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
          <X className="w-4 h-4" />
        </button>

        {/* Partner hero */}
        <div className="flex flex-col items-center pt-9 pb-6 px-6"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="relative mb-3">
            <Avatar src={groupIcon} name={groupName} size="xl" status={partnerStatus} />
          </div>
          <p className="font-bold text-lg" style={{ color: "var(--t1)", fontFamily: "var(--font-display)" }}>
            {groupName}
          </p>
          <p className="text-xs font-medium mt-0.5" style={{ color: STATUS_COLOR[partnerStatus] }}>
            {STATUS_LABEL[partnerStatus]}
          </p>

          <div className="flex gap-3 mt-5">
            <QuickActionBtn icon={<Phone className="w-5 h-5" />} label="Аудио" color="#22D3EE"
              onClick={() => toast.info("Аудиозвонок — скоро")} />
            <QuickActionBtn icon={<Video className="w-5 h-5" />} label="Видео" color="#818CF8"
              onClick={() => toast.info("Видеозвонок — скоро")} />
          </div>
        </div>

        {/* Toggle rows */}
        <div className="px-3 py-3 flex flex-col gap-1" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <ActionRow
            icon={<Paperclip className="w-4 h-4" />}
            label="Медиа и файлы"
            color="#8B9BFF"
            onClick={onOpenMedia}
          />
          <ToggleRow
            icon={muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            label="Отключить звук"
            active={muted}
            onToggle={() => setMuted((v) => !v)}
          />
          <ToggleRow
            icon={notifOff ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            label="Уведомления"
            active={!notifOff}
            onToggle={() => setNotifOff((v) => !v)}
          />
        </div>

        {/* Danger rows */}
        <div className="px-3 py-3 flex flex-col gap-1">
          {confirmDelete === null ? (
            <>
              <ActionRow icon={<Trash2 className="w-4 h-4" />} label="Удалить у меня" color="#F87171"
                onClick={() => setConfirmDelete("me")} />
              <ActionRow icon={<AlertTriangle className="w-4 h-4" />} label="Удалить для обоих" color="#FB923C"
                onClick={() => setConfirmDelete("both")} />
            </>
          ) : (
            <div className="rounded-2xl p-4 flex flex-col gap-3"
              style={{ background: "rgba(251,113,133,0.08)", border: "1px solid rgba(251,113,133,0.2)" }}>
              <p className="text-sm font-medium text-center" style={{ color: "var(--t1)" }}>
                {confirmDelete === "me"
                  ? "Диалог пропадёт только у вас. Собеседник его сохранит."
                  : "Диалог удалится у обоих участников. Это действие необратимо."}
              </p>
              <div className="flex gap-2">
                <button className="flex-1 btn btn-secondary btn-sm" onClick={() => setConfirmDelete(null)} disabled={loading}>
                  Отмена
                </button>
                <button
                  className="flex-1 btn btn-sm font-bold"
                  disabled={loading}
                  onClick={confirmDelete === "me" ? handleDeleteForMe : handleDeleteForBoth}
                  style={{ background: "#EF4444", color: "#fff", border: "none", boxShadow: "0 2px 12px rgba(239,68,68,0.35)" }}
                >
                  {loading ? "..." : "Удалить"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-components ─── */
function HBtn({ children, onClick, title, active }: { children: React.ReactNode; onClick: () => void; title: string; active?: boolean }) {
  return (
    <button onClick={onClick} title={title} className="flex items-center justify-center rounded-xl transition-all"
      style={{ width: 34, height: 34, color: active ? "var(--primary-light)" : "var(--t2)", background: active ? "rgba(77,121,232,0.14)" : "transparent" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(77,121,232,0.12)"; (e.currentTarget as HTMLElement).style.color = "var(--t1)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = active ? "rgba(77,121,232,0.14)" : "transparent"; (e.currentTarget as HTMLElement).style.color = active ? "var(--primary-light)" : "var(--t2)"; }}>
      {children}
    </button>
  );
}

function QuickActionBtn({ icon, label, color, onClick }: { icon: React.ReactNode; label: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 px-6 py-3 rounded-2xl transition-all"
      style={{ background: `${color}18`, border: `1px solid ${color}30`, color, minWidth: 80 }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${color}28`; (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = `${color}18`; (e.currentTarget as HTMLElement).style.transform = "none"; }}>
      {icon}
      <span className="text-xs font-semibold">{label}</span>
    </button>
  );
}

function ToggleRow({ icon, label, active, onToggle }: { icon: React.ReactNode; label: string; active: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-left"
      style={{ background: "transparent" }}
      onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)")}
      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
      <span style={{ color: "rgba(129,140,248,0.9)" }}>{icon}</span>
      <span className="flex-1 text-sm font-medium" style={{ color: "var(--t1)" }}>{label}</span>
      <div className="w-10 h-5 rounded-full transition-all flex-shrink-0 relative"
        style={{ background: active ? "linear-gradient(90deg,#818CF8,#6366F1)" : "rgba(255,255,255,0.12)", boxShadow: active ? "0 0 12px rgba(99,102,241,0.4)" : "none" }}>
        <div className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
          style={{ background: "#fff", left: active ? "calc(100% - 18px)" : "2px", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
      </div>
    </button>
  );
}

function ActionRow({ icon, label, color, onClick }: { icon: React.ReactNode; label: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-left"
      style={{ background: "transparent" }}
      onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = `${color}12`)}
      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
      <span style={{ color }}>{icon}</span>
      <span className="flex-1 text-sm font-semibold" style={{ color }}>{label}</span>
    </button>
  );
}
