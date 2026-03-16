import { useState } from "react";
import { Plus, Compass } from "lucide-react";
import { cn } from "@/utils/cn";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { Avatar } from "@/components/user/Avatar";
import { CreateGroupModal } from "./CreateGroupModal";
import { JoinGroupModal } from "./JoinGroupModal";

export function GroupList() {
  const { groups, activeGroupId, setActiveGroup } = useChatStore();
  const { user } = useAuthStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);

  return (
    <>
      {/* Server sidebar: deepest glass layer */}
      <div
        className="w-[88px] flex flex-col items-center py-4 gap-3 overflow-y-auto overflow-x-hidden flex-shrink-0 scrollbar-hide"
        style={{
          background: "rgba(15, 15, 20, 0.80)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          borderTop: "1px solid rgba(255,255,255,0.08)",
          borderRight: "1px solid rgba(255,255,255,0.04)",
        }}
      >
        {/* Home / Kambar logo */}
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setActiveGroup(null)}
            className={cn(
              "w-14 h-14 flex items-center justify-center transition-all duration-200 group relative rounded-2xl",
              !activeGroupId
                ? "bg-white/15 shadow-[0_0_20px_rgba(99,102,241,0.35)]"
                : "bg-white/5 hover:bg-white/12 hover:shadow-[0_0_14px_rgba(99,102,241,0.25)]"
            )}
            style={{ border: "1px solid rgba(255,255,255,0.10)" }}
            title="Kambar — Главная"
          >
            <span
              className="font-heading text-xl font-black"
              style={{ color: !activeGroupId ? "#fff" : "rgba(255,255,255,0.5)" }}
            >
              K
            </span>
          </button>
          {!activeGroupId && (
            <span
              className="absolute left-[-9px] top-1/2 -translate-y-1/2 w-1 h-7 rounded-r-full"
              style={{ background: "rgba(99,102,241,1)", boxShadow: "0 0 10px rgba(99,102,241,0.7)" }}
            />
          )}
        </div>

        {/* Separator */}
        <div className="w-8 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

        {/* Groups */}
        {groups.map((group) => {
          const isActive = activeGroupId === group.id;
          return (
            <div key={group.id} className="relative flex-shrink-0">
              <button
                onClick={() => setActiveGroup(group.id)}
                title={group.name}
                className={cn(
                  "w-14 h-14 transition-all duration-200 overflow-hidden rounded-2xl",
                  isActive
                    ? "bg-white/15 shadow-[0_0_20px_rgba(99,102,241,0.35)]"
                    : "bg-white/5 hover:bg-white/12 hover:shadow-[0_0_14px_rgba(99,102,241,0.25)]"
                )}
                style={{ border: "1px solid rgba(255,255,255,0.10)" }}
              >
                {group.icon_url ? (
                  <img src={group.icon_url} alt={group.name} className="w-full h-full object-cover" />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center text-base font-heading font-extrabold"
                    style={{ color: isActive ? "#fff" : "rgba(255,255,255,0.55)" }}
                  >
                    {group.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </button>
              {isActive && (
                <span
                  className="absolute left-[-9px] top-1/2 -translate-y-1/2 w-1 h-7 rounded-r-full"
                  style={{ background: "rgba(99,102,241,1)", boxShadow: "0 0 10px rgba(99,102,241,0.7)" }}
                />
              )}
            </div>
          );
        })}

        <div className="w-8 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

        {/* Create group */}
        <button
          onClick={() => setShowCreateModal(true)}
          title="Создать группу"
          className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 bg-white/5 hover:bg-white/10 flex-shrink-0"
          style={{ border: "1px dashed rgba(255,255,255,0.15)" }}
        >
          <Plus className="w-5 h-5" strokeWidth={1.5} style={{ color: "rgba(255,255,255,0.5)" }} />
        </button>

        {/* Join group */}
        <button
          onClick={() => setShowJoinModal(true)}
          title="Вступить в группу"
          className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 bg-white/5 hover:bg-white/10 flex-shrink-0"
          style={{ border: "1px dashed rgba(255,255,255,0.15)" }}
        >
          <Compass className="w-5 h-5" strokeWidth={1.5} style={{ color: "rgba(255,255,255,0.5)" }} />
        </button>

        <div className="flex-1" />

        {/* User avatar */}
        {user && (
          <button className="w-12 h-12 rounded-2xl overflow-hidden transition-all duration-200 hover:shadow-[0_0_10px_rgba(99,102,241,0.2)] flex-shrink-0"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}>
            <Avatar src={user.avatar_url} name={user.nickname} size="md" />
          </button>
        )}
      </div>

      <CreateGroupModal open={showCreateModal} onClose={() => setShowCreateModal(false)} />
      <JoinGroupModal open={showJoinModal} onClose={() => setShowJoinModal(false)} />
    </>
  );
}
