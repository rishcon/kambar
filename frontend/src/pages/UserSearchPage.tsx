import { useState, useCallback } from "react";
import { Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/user/Avatar";
import { Button } from "@/components/ui/Button";
import { usersApi } from "@/api/users";
import { groupsApi } from "@/api/groups";
import { getApiError } from "@/api/client";
import type { User } from "@/types/models";

interface UserSearchPageProps {
  onInvite?: (userId: string) => Promise<void>;
  groupId?: string;
  title?: string;
}

export function UserSearchPage({ onInvite, groupId, title = "Найти людей" }: UserSearchPageProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);

  const search = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const data = await usersApi.searchUsers(q.trim());
      setResults(data.users);
    } catch (e) { toast.error(getApiError(e)); }
    finally { setLoading(false); }
  }, []);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    const timer = setTimeout(() => search(val), 400);
    return () => clearTimeout(timer);
  };

  const handleInvite = async (userId: string) => {
    if (!groupId) return;
    setInviting(userId);
    try {
      await groupsApi.inviteUser(groupId, userId);
      toast.success("Приглашение отправлено");
    } catch (e) { toast.error(getApiError(e)); }
    finally { setInviting(null); }
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-heading text-base font-extrabold" style={{ color: "#E2EAF8" }}>{title}</h2>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: "rgba(90,132,192,0.4)" }} />
        <input className="input-field pl-10" placeholder="Поиск по имени..."
          value={query} onChange={handleInput} />
      </div>

      {loading && (
        <div className="flex justify-center py-4">
          <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin"
            style={{ borderColor: "rgba(212,147,10,0.3)", borderTopColor: "transparent" }} />
        </div>
      )}

      {!loading && results.length === 0 && query.length >= 2 && (
        <p className="text-xs font-semibold text-center py-4"
          style={{ color: "rgba(90,132,192,0.4)" }}>
          Ничего не найдено по «{query}»
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        {results.map((user) => (
          <div key={user.id} className="flex items-center gap-3 p-3 rounded-xl"
            style={{ background: "rgba(12,30,68,0.3)", border: "1px solid rgba(90,132,192,0.08)" }}>
            <Avatar src={user.avatar_url} name={user.nickname} size="md" status={user.status as any} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: "#E2EAF8" }}>{user.nickname}</p>
              <p className="text-[10px] font-semibold" style={{ color: "rgba(90,132,192,0.5)" }}>@{user.username}</p>
            </div>
            {groupId && (
              <Button variant="secondary" size="sm" onClick={() => handleInvite(user.id)}
                loading={inviting === user.id} className="flex-shrink-0">
                <UserPlus className="w-3.5 h-3.5" /> Пригласить
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
