import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AudioLines,
  FileText,
  Images,
  Link as LinkIcon,
  Loader2,
  LogOut,
  MoreHorizontal,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { groupsApi } from "@/api/groups";
import { messagesApi } from "@/api/messages";
import { useProfileStore } from "@/store/profileStore";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/user/Avatar";
import type { Group, GroupMember, UserStatus } from "@/types/models";
import { collectAttachmentsFromMessages } from "@/utils/mediaLibrary";

interface RoomTarget {
  id: string;
  name: string;
}

interface ChatInfoModalProps {
  open: boolean;
  onClose: () => void;
  group: Group;
  roomTargets: RoomTarget[];
  partnerStatus?: UserStatus;
  onOpenMedia: (tab?: "all" | "media" | "photo" | "video" | "file") => void;
  onOpenSettings: () => void;
  onLeave?: () => void;
  leaveLabel?: string;
}

interface InfoStats {
  photo: number;
  video: number;
  file: number;
  audio: number;
  link: number;
}

const LINK_RE = /(?:https?:\/\/|www\.)[^\s<]+/gi;

export function ChatInfoModal({
  open,
  onClose,
  group,
  roomTargets,
  partnerStatus,
  onOpenMedia,
  onOpenSettings,
  onLeave,
  leaveLabel = "Покинуть",
}: ChatInfoModalProps) {
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [stats, setStats] = useState<InfoStats>({ photo: 0, video: 0, file: 0, audio: 0, link: 0 });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [memberList, statResult] = await Promise.all([
          groupsApi.getMembers(group.id).catch(() => [] as GroupMember[]),
          loadStats(roomTargets),
        ]);

        if (cancelled) return;
        setMembers(memberList);
        setStats(statResult);
      } catch {
        if (!cancelled) toast.error("Не удалось загрузить информацию по чату");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [group.id, open, roomTargets]);

  const { openPanel } = useProfileStore();

  const totalMembers = members.length || group.member_count;
  const memberSubtitle = group.is_dm
    ? (partnerStatus ? statusLabel(partnerStatus) : "Личный чат")
    : `${totalMembers} участников`;

  const previewMembers = useMemo(() => members.slice(0, 12), [members]);

  return (
    <Modal open={open} onClose={onClose} size="lg" className="max-w-[440px]">
      <div className="-mx-6 -my-5 overflow-hidden">
        <div
          className="relative px-6 pb-5 pt-8"
          style={{
            background: "linear-gradient(180deg, rgba(44,54,70,0.98), rgba(30,38,52,0.98))",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/4 text-white/72 transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <Avatar src={group.icon_url} name={group.name} size="xl" status={group.is_dm ? partnerStatus : undefined} />
            <h3 className="mt-4 text-[22px] font-bold text-white">{group.name}</h3>
            <p className="mt-1 text-sm text-white/45">{memberSubtitle}</p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <HeroAction label="Медиа" icon={<Images className="h-5 w-5" />} onClick={() => onOpenMedia("all")} />
            <HeroAction label={leaveLabel} icon={<LogOut className="h-5 w-5" />} onClick={onLeave ?? onClose} />
            <HeroAction label="Ещё" icon={<MoreHorizontal className="h-5 w-5" />} onClick={onOpenSettings} />
          </div>
        </div>

        <div style={{ background: "rgba(21,29,39,0.98)" }}>
          <div className="px-4 py-4">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-white/55" />
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <StatRow icon={<Images className="h-4 w-4" />} label="Фотографии" count={stats.photo} onClick={() => onOpenMedia("photo")} />
                <StatRow icon={<Video className="h-4 w-4" />} label="Видео" count={stats.video} onClick={() => onOpenMedia("video")} />
                <StatRow icon={<FileText className="h-4 w-4" />} label="Файлы" count={stats.file} onClick={() => onOpenMedia("file")} />
                <StatRow icon={<AudioLines className="h-4 w-4" />} label="Аудиофайлы" count={stats.audio} onClick={() => onOpenMedia("file")} />
                <StatRow icon={<LinkIcon className="h-4 w-4" />} label="Ссылки" count={stats.link} />
              </div>
            )}
          </div>

          <div className="h-3 bg-white/[0.03]" />

          {!group.is_dm && (
            <div className="px-4 py-4">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white/92">
                  <Users className="h-4 w-4 text-white/55" />
                  <span>{totalMembers} участников</span>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-white/55" />
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {previewMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center gap-3 rounded-[18px] px-2 py-2.5 transition-colors hover:bg-white/[0.05] cursor-pointer"
                      onClick={() => openPanel(member.user.id)}
                    >
                      <Avatar src={member.user.avatar_url} name={member.user.nickname} size="sm" status={member.user.status} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/92">{member.user.nickname}</p>
                        <p className="mt-0.5 truncate text-xs text-white/42">
                          {statusLabel(member.user.status)}
                        </p>
                      </div>
                    </div>
                  ))}
                  {previewMembers.length === 0 && (
                    <p className="px-2 py-6 text-center text-xs text-white/42">Не удалось загрузить список участников.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function HeroAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-[18px] border px-3 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/8"
      style={{ background: "rgba(19,28,38,0.78)", borderColor: "rgba(255,255,255,0.05)" }}
    >
      <span className="text-white/78">{icon}</span>
      <span className="text-[13px]">{label}</span>
    </button>
  );
}

function StatRow({
  icon,
  label,
  count,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="flex h-9 w-9 items-center justify-center text-white/60">{icon}</span>
      <span className="flex-1 text-left text-[15px] text-white/88">{label}</span>
      <span className="text-sm font-medium text-[#9cd5ff]">{count}</span>
    </>
  );

  if (!onClick) {
    return <div className="flex items-center gap-3 rounded-[16px] px-1 py-1.5">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-[16px] px-1 py-1.5 transition-colors hover:bg-white/[0.04]"
    >
      {content}
    </button>
  );
}

async function loadStats(roomTargets: RoomTarget[]) {
  const stats: InfoStats = { photo: 0, video: 0, file: 0, audio: 0, link: 0 };

  await Promise.all(
    roomTargets.map(async (room) => {
      let before: string | undefined;
      let page = 0;

      while (page < 3) {
        const data = await messagesApi.getMessages(room.id, 50, before);
        const messages = Array.isArray(data) ? data : data.messages ?? [];
        if (messages.length === 0) break;

        const attachments = collectAttachmentsFromMessages(messages, room.id, room.name);
        for (const item of attachments) {
          if (item.kind === "photo") stats.photo += 1;
          else if (item.kind === "video") stats.video += 1;
          else if (item.kind === "audio") stats.audio += 1;
          else stats.file += 1;
        }

        for (const message of messages) {
          const content = message.content ?? "";
          stats.link += Array.from(content.matchAll(LINK_RE)).length;
        }

        if (messages.length < 50) break;
        before = messages[0]?.id;
        page += 1;
      }
    }),
  );

  return stats;
}

function statusLabel(status: UserStatus) {
  if (status === "online") return "в сети";
  if (status === "busy") return "занят";
  if (status === "idle") return "отошёл";
  if (status === "invisible") return "невидимка";
  return "был(а) недавно";
}
