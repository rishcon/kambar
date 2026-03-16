import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";

export function TypingIndicator({ roomId }: { roomId: string }) {
  const { typingUsers } = useChatStore();
  const { user } = useAuthStore();

  // Filter for this room, exclude current user
  const typing = typingUsers.filter(
    (t) => t.roomId === roomId && t.userId !== user?.id
  );

  if (typing.length === 0) return null;

  const names = typing.map((t) => t.username);
  let text = "";
  if (names.length === 1) {
    text = `${names[0]} печатает...`;
  } else if (names.length === 2) {
    text = `${names[0]} и ${names[1]} печатают...`;
  } else {
    text = `${names[0]} и ещё ${names.length - 1} печатают...`;
  }

  return (
    <div className="flex items-center gap-2 px-5 pb-1 h-6">
      {/* Animated dots */}
      <div
        className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl"
        style={{
          background: "rgba(129,140,248,0.08)",
          border: "1px solid rgba(129,140,248,0.1)",
        }}>
        <span className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "var(--purple-light)" }} />
        <span className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "var(--purple-light)" }} />
        <span className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "var(--purple-light)" }} />
      </div>
      <span className="text-xs font-medium" style={{ color: "var(--t3)" }}>
        {text}
      </span>
    </div>
  );
}
