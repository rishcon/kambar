import { useState, useCallback, useEffect, useRef } from "react";
import {
  MessageSquare,
  Users,
  Search,
  Check,
  X,
  UserMinus,
} from "lucide-react";
import { Avatar } from "@/components/user/Avatar";
import { Modal } from "@/components/ui/Modal";
import { toast } from "sonner";
import { friendsApi, type FriendshipRecord } from "@/api/friends";
import { usersApi } from "@/api/users";
import { groupsApi } from "@/api/groups";
import { roomsApi } from "@/api/messages";
import type { User } from "@/types/models";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useChatStore } from "@/store/chatStore";
import { useProfileStore } from "@/store/profileStore";

const STATUS_COLOR_MAP: Record<string, string> = {
  online: "#34D399", busy: "#F87171", idle: "#FBBF24", invisible: "#6B7280", offline: "#6B7280",
};
const STATUS_LABEL_MAP: Record<string, string> = {
  online: "В сети", busy: "Занят(а)", idle: "Не активен", invisible: "Невидимка", offline: "Не в сети",
};

interface FriendsModalProps {
  open: boolean;
  onClose: () => void;
}

export function FriendsModal({ open, onClose }: FriendsModalProps) {
  type SubTab = "friends" | "requests" | "add";
  const [subTab, setSubTab] = useState<SubTab>("friends");
  const [friends, setFriends] = useState<FriendshipRecord[]>([]);
  const [requests, setRequests] = useState<FriendshipRecord[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name: string } | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { addListener } = useWebSocket();
  const { setActiveGroup, setActiveRoom, setRooms, setNavTab, userStatuses } = useChatStore();
  const { openPanel } = useProfileStore();

  const normalizeFriendships = (records: FriendshipRecord[] | undefined | null) => {
    if (!Array.isArray(records)) return [];
    return records.filter((item): item is FriendshipRecord => Boolean(item?.id && item?.friend?.id));
  };

  const refresh = useCallback(async () => {
    setLoadingFriends(true);
    try {
      const [f, r] = await Promise.all([friendsApi.list(), friendsApi.requests()]);
      setFriends(normalizeFriendships(f));
      setRequests(normalizeFriendships(r));
    } catch (e) {
      setFriends([]);
      setRequests([]);
      toast.error(getErrorMessage(e, "Не удалось загрузить друзей"));
    } finally {
      setLoadingFriends(false);
    }
  }, []);

  useEffect(() => { 
    if (open) {
      setSubTab("friends");
      refresh();
    }
  }, [open, refresh]);

  useEffect(() => {
    const unsub = addListener((event) => {
      if (
        event.type === "friend.request" ||
        event.type === "friend.accepted" ||
        event.type === "friend.removed"
      ) {
        refresh();
      }
    });
    return () => { unsub(); };
  }, [addListener, refresh]);

  useEffect(() => {
    if (subTab !== "add") return;
    if (!searchQ.trim()) { setSearchResults([]); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await usersApi.searchUsers(searchQ.trim(), 10);
        setSearchResults(res.users ?? []);
      } catch { setSearchResults([]); }
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQ, subTab]);

  async function handleAccept(id: string) {
    setActionId(id);
    try { await friendsApi.accept(id); await refresh(); toast.success("Добавлен в друзья"); }
    catch { toast.error("Ошибка"); } finally { setActionId(null); }
  }
  async function handleReject(id: string) {
    setActionId(id);
    try { await friendsApi.reject(id); await refresh(); }
    catch { toast.error("Ошибка"); } finally { setActionId(null); }
  }
  async function handleRemove(id: string) {
    setActionId(id);
    try { await friendsApi.remove(id); await refresh(); toast.success("Друг удален"); }
    catch { toast.error("Ошибка удаления"); } finally { setActionId(null); }
  }
  async function handleSendRequest(userId: string) {
    setActionId(userId);
    try { await friendsApi.sendRequest(userId); toast.success("Заявка отправлена"); }
    catch (e: any) {
      const msg = e?.response?.data?.detail ?? "Ошибка";
      toast.error(msg);
    } finally { setActionId(null); }
  }

  async function handleMessage(userId: string) {
    try {
      const dmGroup = await groupsApi.startConversation(userId);
      const dmRooms = await roomsApi.getRooms(dmGroup.id);
      if (dmRooms && dmRooms.length > 0) {
        setRooms(dmGroup.id, dmRooms);
        setNavTab("dms");
        setActiveGroup(dmGroup.id);
        setActiveRoom(dmRooms[0].id);
        onClose();
      } else {
        toast.error("Ошибка открытия чата");
      }
    } catch {
      toast.error("Не удалось начать диалог");
    }
  }

  const TABS: { id: SubTab; label: string; badge?: number }[] = [
    { id: "friends", label: "Друзья" },
    { id: "requests", label: "Заявки", badge: requests.length || undefined },
    { id: "add", label: "Добавить" },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Управление друзьями" size="lg">
      <div className="flex flex-col h-[600px]">
        {/* Tabs */}
        <div className="flex gap-2 p-1 rounded-2xl mb-6" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all duration-300"
              style={{
                background: subTab === t.id ? "rgba(255,255,255,0.07)" : "transparent",
                color: subTab === t.id ? "#fff" : "rgba(255,255,255,0.35)",
                border: subTab === t.id ? "1px solid rgba(255,255,255,0.1)" : "1px solid transparent",
                boxShadow: subTab === t.id ? "0 4px 12px rgba(0,0,0,0.2)" : "none",
              }}
            >
              {t.label}
              {t.badge !== undefined && (
                <span className="px-1.5 h-4 min-w-[16px] rounded-full flex items-center justify-center text-[9px] font-black"
                  style={{ background: "#F87171", color: "#fff" }}>
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide flex flex-col gap-3 pr-2">
          {/* ── Friends list ── */}
          {subTab === "friends" && (
            loadingFriends
              ? <LoadingState text="Загружаем друзей..." />
              : friends.length === 0
              ? <Empty icon={<Users className="w-6 h-6" />} text="Нет друзей.\nНайди новых!" />
              : friends.map((fr) => (
                <div key={fr.id} className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 cursor-pointer"
                  style={{ 
                    background: "rgba(255,255,255,0.02)", 
                    border: "1px solid rgba(255,255,255,0.04)",
                  }}
                  onClick={() => openPanel(fr.friend.id)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                  >
                  <div className="relative flex-shrink-0">
                    <Avatar src={fr.friend.avatar_url} name={fr.friend.nickname} size="md" />
                    <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-[3px]"
                      style={{ background: STATUS_COLOR_MAP[userStatuses[fr.friend.id] ?? fr.friend.status] ?? "#6B7280", borderColor: "#0d1117" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate" style={{ fontSize: 16, color: "#fff" }}>{fr.friend.nickname}</p>
                    <p className="text-[12px] font-medium tracking-wide uppercase opacity-60" style={{ color: STATUS_COLOR_MAP[userStatuses[fr.friend.id] ?? fr.friend.status] ?? "#6B7280" }}>
                      {STATUS_LABEL_MAP[userStatuses[fr.friend.id] ?? fr.friend.status] ?? "Не в сети"}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      title="Написать сообщение"
                      onClick={(e) => { e.stopPropagation(); handleMessage(fr.friend.id); }}
                      className="w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300"
                      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)" }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(99,102,241,0.15)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(99,102,241,0.3)";
                        (e.currentTarget as HTMLElement).style.color = "#818cf8";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.08)";
                        (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)";
                      }}
                    >
                      <MessageSquare className="w-5 h-5" strokeWidth={2} />
                    </button>

                    <button
                      title="Удалить из друзей"
                      onClick={(e) => { e.stopPropagation(); setConfirmTarget({ id: fr.id, name: fr.friend.nickname }); }}
                      disabled={actionId === fr.id}
                      className="w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300"
                      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)" }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.12)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.25)";
                        (e.currentTarget as HTMLElement).style.color = "#ef4444";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                        (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.08)";
                        (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.4)";
                      }}
                    >
                      <UserMinus className="w-5 h-5" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              ))
          )}

          {/* ── Requests ── */}
          {subTab === "requests" && (
            loadingFriends
              ? <LoadingState text="Загружаем заявки..." />
              : requests.length === 0
              ? <Empty icon={<MessageSquare className="w-6 h-6" />} text="Нет входящих заявок" />
              : requests.map((fr) => (
                <div key={fr.id} className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300"
                  style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)";
                  }}>
                  <Avatar src={fr.friend.avatar_url} name={fr.friend.nickname} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate" style={{ fontSize: 16, color: "#fff" }}>{fr.friend.nickname}</p>
                    <p className="text-[12px] font-medium tracking-wide uppercase opacity-40">@{fr.friend.username}</p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={() => handleAccept(fr.id)} disabled={actionId === fr.id}
                      className="w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300"
                      style={{ background: "rgba(52,211,153,0.1)", border: "1px solid rgba(52,211,153,0.2)", color: "#34D399" }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(52,211,153,0.2)";
                        e.currentTarget.style.borderColor = "rgba(52,211,153,0.4)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(52,211,153,0.1)";
                        e.currentTarget.style.borderColor = "rgba(52,211,153,0.2)";
                      }}>
                      <Check className="w-5 h-5" strokeWidth={2.5} />
                    </button>
                    <button onClick={() => handleReject(fr.id)} disabled={actionId === fr.id}
                      className="w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-300"
                      style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.15)", color: "#F87171" }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(248,113,113,0.2)";
                        e.currentTarget.style.borderColor = "rgba(248,113,113,0.4)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(248,113,113,0.08)";
                        e.currentTarget.style.borderColor = "rgba(248,113,113,0.15)";
                      }}>
                      <X className="w-5 h-5" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              ))
          )}

          {/* ── Add friend (user search) ── */}
          {subTab === "add" && (
            <>
              <div className="relative mb-4 px-1">
                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20">
                  <Search className="w-5 h-5" />
                </div>
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Поиск по nickname или @username..."
                  className="w-full rounded-2xl pl-12 pr-4 py-4 text-[14px] outline-none transition-all duration-300 focus:ring-2 focus:ring-indigo-500/20"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.05)",
                    color: "#fff",
                  }}
                />
              </div>
              {searchResults.length === 0 && searchQ.trim() && (
                <p className="text-center text-[12px] font-medium py-12 uppercase tracking-widest opacity-20">Никого не найдено</p>
              )}
              {searchResults.map((u) => (
                <div key={u.id} className="group flex items-center gap-4 px-4 py-4 rounded-2xl transition-all duration-300"
                  style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)";
                  }}>
                  <Avatar src={u.avatar_url} name={u.nickname} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate" style={{ fontSize: 16, color: "#fff" }}>{u.nickname}</p>
                    <p className="text-[12px] font-medium tracking-wide uppercase opacity-40">@{u.username}</p>
                  </div>
                  <button
                    onClick={() => handleSendRequest(u.id)}
                    disabled={actionId === u.id}
                    className="px-6 py-2.5 rounded-xl text-[12px] font-black tracking-widest uppercase transition-all duration-300 flex-shrink-0"
                    style={{ 
                      background: "rgba(99,102,241,0.15)", 
                      border: "1px solid rgba(99,102,241,0.25)", 
                      color: "#818cf8",
                      boxShadow: "0 4px 12px rgba(99,102,241,0.05)"
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(99,102,241,0.25)";
                      e.currentTarget.style.borderColor = "rgba(99,102,241,0.4)";
                      e.currentTarget.style.transform = "translateY(-1px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "rgba(99,102,241,0.15)";
                      e.currentTarget.style.borderColor = "rgba(99,102,241,0.25)";
                      e.currentTarget.style.transform = "translateY(0)";
                    }}>
                    {actionId === u.id ? "..." : "Добавить"}
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmTarget && (
        <Modal open={!!confirmTarget} onClose={() => setConfirmTarget(null)} title="Удалить из друзей">
          <div className="flex flex-col gap-4 p-2">
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 15, lineHeight: 1.6 }}>
              Вы уверены, что хотите удалить пользователя <span className="font-bold text-white">{confirmTarget.name}</span> из списка друзей?
            </p>
            <div className="flex gap-3 justify-end mt-4">
              <button
                onClick={() => setConfirmTarget(null)}
                className="px-5 py-2.5 font-bold text-sm transition-all"
                style={{ color: "rgba(255,255,255,0.5)", borderRadius: 14 }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.9)")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.5)")} 
              >
                Отмена
              </button>
              <button
                onClick={() => {
                  handleRemove(confirmTarget.id);
                  setConfirmTarget(null);
                }}
                className="px-6 py-2.5 font-bold text-sm transition-all shadow-lg"
                style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444", borderRadius: 14, boxShadow: "0 4px 12px rgba(239,68,68,0.1)" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(239,68,68,0.25)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(239,68,68,0.15)")}
              >
                Удалить
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error && "response" in error) {
    const response = (error as { response?: { data?: { detail?: string } } }).response;
    return response?.data?.detail || fallback;
  }
  return fallback;
}

function LoadingState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 py-20 text-center">
      <div
        className="h-14 w-14 rounded-[20px] border border-white/10 bg-white/5"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)" }}
      />
      <p className="text-[13px] font-medium leading-relaxed" style={{ color: "rgba(255,255,255,0.32)" }}>
        {text}
      </p>
    </div>
  );
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 py-20 text-center">
      <div className="w-16 h-16 rounded-[24px] flex items-center justify-center"
        style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.12)", color: "rgba(129,140,248,0.4)" }}>
        {icon}
      </div>
      <p className="text-[13px] font-medium leading-relaxed whitespace-pre-line" style={{ color: "rgba(255,255,255,0.2)" }}>{text}</p>
    </div>
  );
}
