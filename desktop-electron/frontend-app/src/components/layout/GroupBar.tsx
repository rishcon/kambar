import { useState, useMemo } from "react";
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
    icon: <MessageSquare className="w-[22px] h-[22px]" strokeWidth={1.8} />,
    label: "Сообщения",
  },
  {
    id: "groups",
    icon: <Users className="w-[22px] h-[22px]" strokeWidth={1.8} />,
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
        className={cn(
          "group-icon",
          active && "active",
        )}
        style={{
          background: active
            ? "linear-gradient(180deg, rgba(32, 38, 64, 0.95), rgba(18, 22, 40, 0.96))"
            : "rgba(255,255,255,0.03)",
          color: active ? "#d9e8ff" : "rgba(211, 218, 244, 0.62)",
          boxShadow: active ? "0 14px 28px rgba(7, 247, 255, 0.16), inset 0 0 0 1px rgba(95, 217, 255, 0.18)" : undefined,
        }}
      >
        {item.icon}
      </button>
      {badge != null && badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-black bg-[#f05b67] text-white shadow-[0_8px_16px_rgba(240,91,103,0.35)]">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {mention && (
        <span className="absolute -bottom-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[rgba(255,255,255,0.14)] bg-[linear-gradient(180deg,#6fe8ff,#3ccfff)] px-1 text-[11px] font-black text-[#06202a] shadow-[0_8px_18px_rgba(60,207,255,0.35)]">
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
      <aside className="group-bar scrollbar-hide">
        <div className="flex flex-col items-center gap-3 pt-1">
          <div className="group-bar__brand">
            <img
              src="/logo.png"
              alt="Kambar"
              className="h-15 w-15 object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                e.currentTarget.parentElement!.innerHTML = '<span style="font-size:22px;font-weight:900;color:#fff">K</span>';
              }}
            />
          </div>
          <div className="group-bar-separator" />
        </div>

        <div className="flex flex-col gap-3 items-center">
          {NAV_ITEMS.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={navTab === item.id}
              onClick={() => setNavTab(item.id)}
              badge={item.id === "dms" ? dmBadge : item.id === "groups" ? groupBadge : undefined}
              mention={item.id === "dms" ? dmMention : item.id === "groups" ? groupMention : false}
            />
          ))}
        </div>

        <div className="group-bar-separator my-3" />

        <div className="flex flex-col gap-3 items-center">
          <button
            title="Создать группу"
            onClick={() => setShowCreate(true)}
            className="group-icon"
            style={{
              background: "rgba(67, 255, 164, 0.08)",
              color: "#69f4b4",
              border: "1px solid rgba(105, 244, 180, 0.14)",
            }}
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            title="Вступить по коду"
            onClick={() => setShowJoin(true)}
            className="group-icon"
            style={{
              background: "rgba(81, 212, 255, 0.08)",
              color: "#68dfff",
              border: "1px solid rgba(104, 223, 255, 0.14)",
            }}
          >
            <UserPlus className="w-5 h-5" />
          </button>
          <DesktopDownloadEntry variant="groupbar" />
        </div>

        <div className="mt-auto pb-2" />
      </aside>

      <CreateGroupModal open={showCreate} onClose={() => setShowCreate(false)} />
      <JoinGroupModal open={showJoin} onClose={() => setShowJoin(false)} />
    </>
  );
}
