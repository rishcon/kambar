import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Settings, Zap } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "./Avatar";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { usersApi } from "@/api/users";
import { getApiError } from "@/api/client";

const STATUSES = [
  {
    value: "online",
    label: "В сети",
    desc: "Активен",
    dot: "#34D399",
    bg: "rgba(52,211,153,0.08)",
    border: "rgba(52,211,153,0.25)",
    activeBorder: "rgba(52,211,153,0.4)",
  },
  {
    value: "busy",
    label: "Не беспокоить",
    desc: "Уведомления отключены",
    dot: "#FB7185",
    bg: "rgba(251,113,133,0.08)",
    border: "rgba(251,113,133,0.25)",
    activeBorder: "rgba(251,113,133,0.4)",
  },
  {
    value: "invisible",
    label: "Невидимый",
    desc: "Выгляжу офлайн",
    dot: "#4A5272",
    bg: "rgba(74,82,114,0.08)",
    border: "rgba(74,82,114,0.2)",
    activeBorder: "rgba(74,82,114,0.35)",
  },
];

export function UserStatusModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, setUser, logout } = useAuthStore();
  const userStatuses = useChatStore((s) => s.userStatuses);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const setStatus = async (status: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const updated = await usersApi.updateMe({ status });
      setUser(updated);
      useChatStore.getState().setUserStatus(updated.id, status);
      toast.success("Статус обновлён");
    } catch (e) {
      toast.error(getApiError(e));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    const rt = localStorage.getItem("refresh_token");
    if (rt) import("@/api/auth").then(({ authApi }) => authApi.logout(rt).catch(() => {}));
    logout();
    navigate("/login");
    onClose();
  };

  if (!user) return null;

  const resolvedStatus = (userStatuses[user.id] || user.status || "offline") as string;
  const currentStatus = STATUSES.find((s) => s.value === resolvedStatus) || (resolvedStatus === "offline" ? {
    value: "offline",
    label: "Не в сети",
    desc: "Оффлайн",
    dot: "#4A5272",
    bg: "rgba(74,82,114,0.08)",
    border: "rgba(74,82,114,0.2)",
    activeBorder: "rgba(74,82,114,0.35)",
  } : STATUSES[0]);

  return (
    <Modal open={open} onClose={onClose} title="Профиль" size="sm">
      <div className="flex flex-col gap-4">
        {/* Profile card */}
        <div
          className="flex items-center gap-3.5 p-4 rounded-2xl"
          style={{
            background: "linear-gradient(135deg, rgba(129,140,248,0.08), rgba(103,232,249,0.04))",
            border: "1px solid rgba(139,148,255,0.12)",
          }}>
          <div className="relative flex-shrink-0">
            <Avatar src={user.avatar_url} name={user.nickname} size="lg" />
            <div
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2"
              style={{
                background: currentStatus.dot,
                borderColor: "var(--panel)",
                boxShadow: `0 0 8px ${currentStatus.dot}`,
              }}
            />
          </div>
          <div className="min-w-0">
            <p
              className="font-bold truncate"
              style={{ fontSize: 15, color: "var(--t1)", fontFamily: "var(--font-display)" }}>
              {user.nickname}
            </p>
            <p className="text-xs truncate mt-0.5" style={{ color: "var(--t3)" }}>
              @{user.username}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: currentStatus.dot, boxShadow: `0 0 5px ${currentStatus.dot}` }}
              />
              <span className="text-xs font-medium" style={{ color: "var(--t2)" }}>
                {currentStatus.label}
              </span>
            </div>
          </div>
          <div className="ml-auto flex-shrink-0">
            <Zap className="w-4 h-4" style={{ color: "var(--purple-light)", opacity: 0.6 }} />
          </div>
        </div>

        {/* Status selector */}
        <div>
          <label className="k-label">Статус</label>
          <div className="flex flex-col gap-1.5">
            {STATUSES.map((s) => {
              const active = resolvedStatus === s.value;
              return (
                <button
                  key={s.value}
                  onClick={() => setStatus(s.value)}
                  disabled={loading}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-left"
                  style={{
                    background: active ? s.bg : "transparent",
                    border: `1px solid ${active ? s.activeBorder : "var(--border)"}`,
                    color: active ? "var(--t1)" : "var(--t2)",
                    boxShadow: active ? `0 0 12px ${s.bg}` : "none",
                  }}
                  onMouseEnter={(e) => {
                    if (!active) e.currentTarget.style.background = s.bg;
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.background = "transparent";
                  }}>
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{
                      background: s.dot,
                      boxShadow: active ? `0 0 8px ${s.dot}` : "none",
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <span>{s.label}</span>
                    {active && (
                      <span className="text-[10px] ml-2 opacity-50">{s.desc}</span>
                    )}
                  </div>
                  {active && (
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: s.bg, color: s.dot, border: `1px solid ${s.border}` }}>
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: 1, background: "var(--divider)" }} />

        {/* Actions */}
        <div className="flex flex-col gap-1">
          <button
            onClick={() => { navigate("/settings"); onClose(); }}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all"
            style={{ color: "var(--t2)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(129,140,248,0.07)";
              e.currentTarget.style.color = "var(--t1)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = "var(--t2)";
            }}>
            <Settings className="w-4 h-4" />
            Настройки аккаунта
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all"
            style={{ color: "rgba(251,113,133,0.65)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(251,113,133,0.08)";
              e.currentTarget.style.color = "var(--danger)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = "rgba(251,113,133,0.65)";
            }}>
            <LogOut className="w-4 h-4" />
            Выйти из аккаунта
          </button>
        </div>
      </div>
    </Modal>
  );
}
