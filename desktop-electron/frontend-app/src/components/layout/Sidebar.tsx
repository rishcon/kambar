import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Compass, Settings, LogOut, Search, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/utils/cn";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { roomsApi } from "@/api/messages";
import { Avatar } from "@/components/user/Avatar";
import { CreateGroupModal } from "./CreateGroupModal";
import { JoinGroupModal } from "./JoinGroupModal";
import type { Group } from "@/types/models";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

/* Deterministic gradient by group id */
const gradientClass = (id: string) => {
  const n = id.charCodeAt(0) + id.charCodeAt(id.length - 1);
  return `group-avatar-${n % 8}`;
};

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { groups, activeGroupId, setActiveGroup, setActiveRoom, setRooms, rooms } = useChatStore();

  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [loadingGroup, setLoadingGroup] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const handleGroupSelect = useCallback(async (group: Group) => {
    if (group.id === activeGroupId) return;
    setLoadingGroup(group.id);
    setActiveGroup(group.id);
    setActiveRoom(null);
    try {
      const loaded = await roomsApi.getRooms(group.id);
      const list = Array.isArray(loaded) ? loaded : [];
      setRooms(group.id, list);
      const firstText = list.find((r) => r.type !== "voice");
      if (firstText) setActiveRoom(firstText.id);
    } catch {
      toast.error("Не удалось загрузить группу");
    } finally {
      setLoadingGroup(null);
    }
  }, [activeGroupId, setActiveGroup, setActiveRoom, setRooms]);

  const handleLogout = () => {
    const rt = localStorage.getItem("refresh_token");
    if (rt) import("@/api/auth").then(({ authApi }) => authApi.logout(rt).catch(() => {}));
    logout();
    navigate("/login");
  };

  const filteredGroups = search.trim()
    ? groups.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
    : groups;

  const w = collapsed ? "w-[72px]" : "w-[300px]";

  return (
    <>
      <aside className={cn(
        "flex flex-col h-full flex-shrink-0 transition-all duration-300 ease-in-out",
        w
      )} style={{
        background: "rgba(30, 30, 35, 0.60)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.07)",
        borderRight: "1px solid rgba(255,255,255,0.03)",
      }}>

        {/* ── Top bar ── */}
        <div className="flex items-center h-16 px-4 flex-shrink-0 gap-3">
          {!collapsed && (
            <>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--active)", border: "1px solid var(--border)" }}>
                <span className="font-heading text-base font-extrabold text-white">K</span>
              </div>
              <span className="font-heading font-extrabold text-base tracking-wide flex-1"
                style={{ color: "var(--t1)" }}>
                KAMBAR
              </span>
            </>
          )}
          {collapsed && (
            <div className="w-full flex justify-center">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: "var(--active)", border: "1px solid var(--border)" }}>
                <span className="font-heading text-base font-extrabold text-white">K</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Search (only expanded) ── */}
        {!collapsed && (
          <div className="px-3 pt-3 pb-2 flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
                style={{ color: "var(--t3)" }} />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск групп..." className="k-input pl-8 text-xs py-2" />
            </div>
          </div>
        )}

        {/* ── Groups header ── */}
        <div className={cn(
          "flex items-center flex-shrink-0",
          collapsed ? "justify-center px-2 pt-2" : "px-3 pt-1 pb-1"
        )}>
          {!collapsed && (
            <span className="k-label flex-1 mb-0">Группы</span>
          )}
          {!collapsed && (
            <div className="flex gap-1">
              <button onClick={() => setShowCreate(true)}
                className="btn-icon-sm" title="Создать группу">
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setShowJoin(true)}
                className="btn-icon-sm" title="Вступить по ссылке">
                <Compass className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* ── Groups list ── */}
        <div className="flex-1 overflow-y-auto px-2 py-1 scrollbar-hide">
          {filteredGroups.length === 0 && !collapsed && (
            <div className="text-center py-8 px-4">
              <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center"
                style={{ background: "var(--hover)", border: "1px solid var(--border)" }}>
                <Compass className="w-5 h-5" style={{ color: "var(--t3)" }} />
              </div>
              <p className="text-xs font-semibold mb-2" style={{ color: "var(--t3)" }}>
                Нет групп
              </p>
              <button onClick={() => setShowCreate(true)}
                className="btn-primary btn-sm">
                <Plus className="w-3 h-3" /> Создать
              </button>
            </div>
          )}

          {filteredGroups.map((group) => {
            const isActive = activeGroupId === group.id;
            const isLoading = loadingGroup === group.id;

            if (collapsed) {
              return (
                <button key={group.id} onClick={() => handleGroupSelect(group)} title={group.name}
                  className="w-full flex justify-center mb-1">
                  <div className={cn(
                    "w-11 h-11 rounded-xl flex items-center justify-center font-heading font-extrabold text-sm text-white transition-all duration-200 relative",
                    gradientClass(group.id),
                    isActive ? "scale-110" : "opacity-70 hover:opacity-100 hover:scale-105"
                  )}>
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : group.name.slice(0, 2).toUpperCase()}
                    {isActive && (
                      <span className="absolute left-[-4px] top-1/2 -translate-y-1/2 w-[2px] h-6 bg-[var(--t1)] rounded-r-sm" />
                    )}
                  </div>
                </button>
              );
            }

            return (
              <button key={group.id} onClick={() => handleGroupSelect(group)}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl mb-1 text-left transition-all duration-150"
                style={{
                  background: isActive ? "rgba(99,102,241,0.12)" : "transparent",
                  border: isActive ? "1px solid rgba(99,102,241,0.25)" : "1px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                }}
                onMouseLeave={(e) => {
                  if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                {/* Square gradient icon */}
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center font-heading font-extrabold text-base text-white flex-shrink-0",
                  gradientClass(group.id)
                )}>
                  {isLoading
                    ? <Loader2 className="w-5 h-5 animate-spin" />
                    : group.name.slice(0, 2).toUpperCase()}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate"
                    style={{ fontSize: 15, color: isActive ? "#fff" : "rgba(255,255,255,0.80)" }}>
                    {group.name}
                  </p>
                  <p className="truncate mt-0.5"
                    style={{ fontSize: 12, color: "rgba(255,255,255,0.32)" }}>
                    {group.member_count > 0 ? `${group.member_count} участников` : "Выберите группу"}
                  </p>
                </div>

                {/* Online dot */}
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ background: isActive ? "#34D399" : "rgba(255,255,255,0.15)" }} />
              </button>
            );
          })}

          {/* Collapsed add button */}
          {collapsed && (
            <button onClick={() => setShowCreate(true)} title="Создать"
              className="w-full flex justify-center mt-1">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center btn-icon"
                style={{ border: "1px dashed var(--border)" }}>
                <Plus className="w-4 h-4" />
              </div>
            </button>
          )}
        </div>

        {/* ── Collapse toggle ── */}
        <button onClick={onToggle}
          className={cn(
            "flex items-center justify-center py-2 mx-2 rounded-xl btn-ghost transition-colors",
            collapsed ? "w-11 h-9 mx-auto" : ""
          )}
          style={{ borderTop: "1px solid var(--divider)", borderRadius: 0, marginBottom: 0, paddingTop: 8, paddingBottom: 8 }}>
          {collapsed
            ? <ChevronRight className="w-4 h-4" />
            : <><ChevronLeft className="w-4 h-4 mr-1" /><span className="text-xs font-medium" style={{ color: "var(--t3)" }}>Свернуть</span></>
          }
        </button>

        {/* ── User ── */}
        {user && (
          <div className={cn(
            "flex-shrink-0 p-2",
            collapsed ? "flex flex-col items-center gap-1" : "flex items-center gap-2"
          )} style={{
            borderTop: "1px solid rgba(255,255,255,0.05)",
            padding: collapsed ? "8px" : "12px",
          }}>
            {collapsed ? (
              <>
                <Avatar src={user.avatar_url} name={user.nickname} size="sm" />
                <button onClick={() => navigate("/settings")} className="btn-icon-sm">
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <button onClick={handleLogout} className="btn-icon-sm" style={{ color: "rgba(255,82,82,0.5)" }}>
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <Avatar src={user.avatar_url} name={user.nickname} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--t1)" }}>{user.nickname}</p>
                  <p className="text-[10px] truncate" style={{ color: "var(--t3)" }}>@{user.username}</p>
                </div>
                <div className="flex gap-0.5">
                  <button onClick={() => navigate("/settings")} className="btn-icon-sm" title="Настройки">
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={handleLogout} className="btn-icon-sm" title="Выйти"
                    style={{ color: "rgba(255,82,82,0.5)" }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#FF5252")}
                    onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,82,82,0.5)")}>
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      <CreateGroupModal open={showCreate} onClose={() => setShowCreate(false)} />
      <JoinGroupModal open={showJoin} onClose={() => setShowJoin(false)} />
    </>
  );
}
