import { useMemo, useState, type CSSProperties } from "react";
import { MessageSquare, Users, Settings, Plus, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/utils/cn";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { Avatar } from "@/components/user/Avatar";
import { CreateGroupModal } from "./CreateGroupModal";
import { JoinGroupModal } from "./JoinGroupModal";
import { DesktopDownloadEntry } from "@/components/ui/DesktopDownloadModal";

type NavTab = "groups" | "dms" | string;

interface NavItem {
  id: NavTab;
  icon: React.ReactNode;
  label: string;
}

const PRIMARY_ITEMS: NavItem[] = [
  { id: "dms", icon: <MessageSquare className="h-[19px] w-[19px]" strokeWidth={1.8} />, label: "Сообщения" },
  { id: "groups", icon: <Users className="h-[19px] w-[19px]" strokeWidth={1.8} />, label: "Группы" },
];

function NavButton({
  item,
  active,
  onClick,
  badge,
  mention,
  motionIndex,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
  badge?: number;
  mention?: boolean;
  motionIndex: number;
}) {
  return (
    <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": motionIndex } as CSSProperties}>
      <button
        type="button"
        title={item.label}
        onClick={onClick}
        className={cn("ref-sidebar__icon-btn", active && "is-active")}
      >
        {item.icon}
      </button>
      {badge != null && badge > 0 && (
        <span className="ref-sidebar__badge">{badge > 99 ? "99+" : badge}</span>
      )}
      {mention && <span className="ref-sidebar__mention">@</span>}
    </div>
  );
}

export function GroupBar() {
  const { navTab, setNavTab, groups, dmGroups, unreadCounts, mentionCounts, setDesktopPanelOpen } = useChatStore();
  const { user } = useAuthStore();
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const navigate = useNavigate();

  const { dmBadge, groupBadge, dmMention, groupMention } = useMemo(() => {
    let dm = 0;
    let grp = 0;
    let dmAt = false;
    let grpAt = false;

    for (const [gid, count] of Object.entries(unreadCounts)) {
      const target = groups.find((item) => item.id === gid) ?? dmGroups.find((item) => item.id === gid);
      if (target?.is_dm) dm += count;
      else if (target) grp += count;
      else dm += count;
    }

    for (const gid of Object.keys(mentionCounts)) {
      const target = groups.find((item) => item.id === gid) ?? dmGroups.find((item) => item.id === gid);
      if (target?.is_dm) dmAt = true;
      else if (target) grpAt = true;
      else dmAt = true;
    }

    return { dmBadge: dm, groupBadge: grp, dmMention: dmAt, groupMention: grpAt };
  }, [dmGroups, groups, mentionCounts, unreadCounts]);

  return (
    <>
      <aside className="group-bar group-bar--steppe ref-sidebar motion-panel-enter">
        <div className="ref-sidebar__top">
          <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 0 } as CSSProperties}>
            <button type="button" className="ref-sidebar__icon-btn ref-sidebar__brand" title="Kambar">
              <img
                src="/logo.png"
                alt="Kambar"
                className="h-6 w-6 object-contain"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                  event.currentTarget.parentElement!.innerHTML = '<span class="ref-sidebar__brand-fallback">K</span>';
                }}
              />
            </button>
          </div>

          <div className="ref-sidebar__stack">
            {PRIMARY_ITEMS.map((item, index) => (
              <NavButton
                key={item.id}
                item={item}
                active={navTab === item.id}
                motionIndex={index + 1}
                badge={item.id === "dms" ? dmBadge : item.id === "groups" ? groupBadge : undefined}
                mention={item.id === "dms" ? dmMention : item.id === "groups" ? groupMention : false}
                onClick={() => {
                  setNavTab(item.id as "groups" | "dms");
                  setDesktopPanelOpen(item.id === "groups" || item.id === "dms");
                }}
              />
            ))}
          </div>
        </div>

        <div className="ref-sidebar__middle">
          <div className="ref-sidebar__stack">
            <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 6 } as CSSProperties}>
              <button
                type="button"
                title="Создать группу"
                onClick={() => setShowCreate(true)}
                className="ref-sidebar__icon-btn ref-sidebar__icon-btn--action"
              >
                <Plus className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </button>
            </div>
            <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 7 } as CSSProperties}>
              <button
                type="button"
                title="Вступить по коду"
                onClick={() => setShowJoin(true)}
                className="ref-sidebar__icon-btn"
              >
                <UserPlus className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </button>
            </div>
            <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 8 } as CSSProperties}>
              <DesktopDownloadEntry variant="groupbar" />
            </div>
          </div>
        </div>

        <div className="ref-sidebar__bottom">
          <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 9 } as CSSProperties}>
            <button
              type="button"
              title="Настройки"
              onClick={() => {
                setDesktopPanelOpen(false);
                navigate("/settings");
              }}
              className="ref-sidebar__icon-btn"
            >
              <Settings className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>
          </div>

          <div className="ref-sidebar__slot motion-rise" style={{ "--motion-index": 10 } as CSSProperties}>
            <button type="button" className="ref-sidebar__avatar-btn" title={user?.nickname ?? "Профиль"}>
              <Avatar src={user?.avatar_url ?? null} name={user?.nickname ?? "?"} size="sm" />
              <span className="ref-sidebar__avatar-status" />
            </button>
          </div>
        </div>
      </aside>

      <CreateGroupModal open={showCreate} onClose={() => setShowCreate(false)} />
      <JoinGroupModal open={showJoin} onClose={() => setShowJoin(false)} />
    </>
  );
}
