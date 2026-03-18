import { useState, useMemo, type CSSProperties } from "react";
import { MessageSquare, Users, Plus, UserPlus } from "lucide-react";
import { cn } from "@/utils/cn";
import { useChatStore } from "@/store/chatStore";
import { CreateGroupModal } from "./CreateGroupModal";
import { JoinGroupModal } from "./JoinGroupModal";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";

type NavTab = "groups" | "dms";

interface NavItem {
  id: NavTab;
  icon: React.ReactNode;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dms",
    icon: <MessageSquare className="w-[21px] h-[21px]" strokeWidth={1.8} />,
    label: "Сообщения",
  },
  {
    id: "groups",
    icon: <Users className="w-[21px] h-[21px]" strokeWidth={1.8} />,
    label: "Группы",
  },
];

function NavButton({
  item,
  active,
  onClick,
  badge,
  mention,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
  badge?: number;
  mention?: boolean;
}) {
  return (
    <div className="relative" title={item.label}>
      <button
        onClick={onClick}
        className={cn("group-icon", active && "active")}
        style={{
          background: active
            ? "linear-gradient(180deg, rgba(28, 33, 48, 0.98), rgba(19, 23, 36, 0.98))"
            : "rgba(255,255,255,0.015)",
          color: active ? "#eef3ff" : "rgba(220, 226, 243, 0.62)",
          border: active
            ? "1px solid rgba(102, 170, 255, 0.18)"
            : "1px solid rgba(255,255,255,0.05)",
          boxShadow: active
            ? "0 14px 30px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255,255,255,0.06)"
            : "none",
        }}
      >
        {item.icon}
      </button>
      {badge != null && badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-black bg-[#ef6a76] text-white shadow-[0_8px_16px_rgba(239,106,118,0.35)]">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {mention && (
        <span className="absolute -bottom-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[rgba(255,255,255,0.12)] bg-[linear-gradient(180deg,#a7d8ff,#6cb7ff)] px-1 text-[11px] font-black text-[#102338] shadow-[0_8px_18px_rgba(108,183,255,0.24)]">
          @
        </span>
      )}
    </div>
  );
}

export function GroupBar() {
  const { navTab, setNavTab, groups, dmGroups, unreadCounts, mentionCounts } = useChatStore();
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  const { dmBadge, groupBadge, dmMention, groupMention } = useMemo(() => {
    let dm = 0;
    let grp = 0;
    let dmAt = false;
    let grpAt = false;
    for (const [gid, count] of Object.entries(unreadCounts)) {
      const g = groups.find((x) => x.id === gid) ?? dmGroups.find((x) => x.id === gid);
      if (g?.is_dm) dm += count;
      else if (g) grp += count;
      else dm += count;
    }
    for (const gid of Object.keys(mentionCounts)) {
      const g = groups.find((x) => x.id === gid) ?? dmGroups.find((x) => x.id === gid);
      if (g?.is_dm) dmAt = true;
      else if (g) grpAt = true;
      else dmAt = true;
    }
    return { dmBadge: dm, groupBadge: grp, dmMention: dmAt, groupMention: grpAt };
  }, [unreadCounts, mentionCounts, groups, dmGroups]);

  return (
    <>
      <aside className="group-bar group-bar--steppe scrollbar-hide motion-panel-enter">
        <div className="flex flex-col items-center gap-3 pt-1">
          <div className="group-bar__brand motion-rise" style={{ "--motion-index": 0 } as CSSProperties}>
            <img
              src="/logo.png"
              alt="Kambar"
              className="h-9 w-9 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                e.currentTarget.parentElement!.innerHTML = '<span style="font-size:20px;font-weight:900;color:#fff">K</span>';
              }}
            />
          </div>
          <div className="group-bar-separator" />
        </div>

        <div className="flex flex-col gap-3 items-center">
          {NAV_ITEMS.map((item, index) => (
            <div key={item.id} className="motion-rise" style={{ "--motion-index": index + 1 } as CSSProperties}>
              <NavButton
                item={item}
                active={navTab === item.id}
                onClick={() => setNavTab(item.id)}
                badge={item.id === "dms" ? dmBadge : item.id === "groups" ? groupBadge : undefined}
                mention={item.id === "dms" ? dmMention : item.id === "groups" ? groupMention : false}
              />
            </div>
          ))}
        </div>

        <div className="group-bar-separator my-3" />

        <div className="flex flex-col gap-3 items-center">
          <button
            title="Создать группу"
            onClick={() => setShowCreate(true)}
            className="group-icon motion-rise"
            style={{
              "--motion-index": 3,
              background: "rgba(34, 94, 72, 0.24)",
              color: "#73e2ae",
              border: "1px solid rgba(115, 226, 174, 0.14)",
            } as CSSProperties}
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            title="Вступить по коду"
            onClick={() => setShowJoin(true)}
            className="group-icon motion-rise"
            style={{
              "--motion-index": 4,
              background: "rgba(41, 78, 120, 0.22)",
              color: "#85c9ff",
              border: "1px solid rgba(133, 201, 255, 0.14)",
            } as CSSProperties}
          >
            <UserPlus className="w-5 h-5" />
          </button>
          <div className="motion-rise" style={{ "--motion-index": 5 } as CSSProperties}>
            <DesktopDownloadEntry variant="groupbar" />
          </div>
        </div>

        <div className="mt-auto pb-2" />
      </aside>

      <CreateGroupModal open={showCreate} onClose={() => setShowCreate(false)} />
      <JoinGroupModal open={showJoin} onClose={() => setShowJoin(false)} />
    </>
  );
}
