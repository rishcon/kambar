import { useEffect, useRef, useCallback, useState, type CSSProperties } from "react";
import { Loader2, ArrowDown, MessageSquare } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { messagesApi } from "@/api/messages";
import { useWebSocket } from "@/hooks/useWebSocket";
import { MessageItem } from "./MessageItem";
import { TypingIndicator } from "./TypingIndicator";
import type { Message } from "@/types/models";

interface MessageListProps {
  roomId: string;
  onReply: (message: Message) => void;
}

export function MessageList({ roomId, onReply }: MessageListProps) {
  const { messages, setMessages, prependMessages } = useChatStore();
  const { subscribe, unsubscribe } = useWebSocket();
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const roomMessages = messages[roomId] || [];

  const scheduleMarkRead = useCallback(() => {
    if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = setTimeout(() => {
      messagesApi.markRead(roomId).catch(() => {});
    }, 600);
  }, [roomId]);

  const scrollToBottom = useCallback((smooth = false) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
    setShowScrollBtn(false);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    subscribe(roomId);
    return () => { unsubscribe(roomId); };
  }, [roomId, subscribe, unsubscribe]);

  useEffect(() => {
    setLoading(true);
    setUnreadCount(0);
    setShowScrollBtn(false);
    isNearBottomRef.current = true;
    prevMsgCountRef.current = 0;
    messagesApi.markRead(roomId).catch(() => {});
    messagesApi.getMessages(roomId, 50)
      .then((data) => {
        const msgs = Array.isArray(data) ? data : data.messages ?? [];
        setMessages(roomId, msgs, msgs.length >= 50, null);
        setHasMore(msgs.length >= 50);
        prevMsgCountRef.current = msgs.length;
        setTimeout(scrollToBottom, 50);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => {
      if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
      messagesApi.markRead(roomId).catch(() => {});
    };
  }, [roomId, scrollToBottom, setMessages]);

  useEffect(() => {
    const currentCount = roomMessages.length;
    const prevCount = prevMsgCountRef.current;

    if (currentCount > prevCount) {
      const newMsgs = currentCount - prevCount;
      if (isNearBottomRef.current) {
        scrollToBottom(true);
        scheduleMarkRead();
      } else {
        setUnreadCount((c) => c + newMsgs);
        setShowScrollBtn(true);
      }
    }
    prevMsgCountRef.current = currentCount;
  }, [roomMessages.length, scheduleMarkRead, scrollToBottom]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || roomMessages.length === 0) return;
    const oldest = roomMessages[0];
    setLoading(true);
    try {
      const data = await messagesApi.getMessages(roomId, 50, oldest.id);
      const msgs = Array.isArray(data) ? data : data.messages ?? [];
      if (msgs.length > 0) prependMessages(roomId, msgs, msgs.length >= 50, null);
      if (msgs.length < 50) setHasMore(false);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [hasMore, loading, prependMessages, roomId, roomMessages]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    if (el.scrollTop < 120) loadMore();
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowScrollBtn(false);
      setUnreadCount(0);
    } else {
      setShowScrollBtn(true);
    }
  };

  const shouldShowHeader = (msg: Message, idx: number) => {
    if (idx === 0) return true;
    const prev = roomMessages[idx - 1];
    if (prev.author.id !== msg.author.id) return true;
    return new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60 * 1000;
  };

  const formatDateLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return "Сегодня";
    const yesterday = new Date(now.getTime() - 86400_000);
    if (d.toDateString() === yesterday.toDateString()) return "Вчера";
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  };

  if (loading && roomMessages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--purple-light)", opacity: 0.6 }} />
      </div>
    );
  }

  let lastDate = "";

  return (
    <div className="message-list-shell flex-1 relative min-h-0">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto py-4 scrollbar-hide"
        style={{ background: "transparent" }}
      >
        {hasMore && (
          <div className="flex justify-center py-3">
            <button onClick={loadMore} className="btn btn-ghost btn-sm gap-1.5">
              {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : "↑ Загрузить ранее"}
            </button>
          </div>
        )}

        {roomMessages.length === 0 && !loading && (
          <div className="flex h-full flex-col items-center justify-center py-16 animate-fade-in">
            <div
              className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{ background: "rgba(129,140,248,0.08)", border: "1px solid rgba(129,140,248,0.12)" }}
            >
              <MessageSquare className="w-7 h-7" strokeWidth={1} style={{ color: "rgba(129,140,248,0.6)" }} />
            </div>
            <p className="mb-1.5 font-semibold" style={{ fontSize: 14, color: "var(--t2)" }}>Начните общение</p>
            <p style={{ fontSize: 13, color: "var(--t3)" }}>Напишите первое сообщение в чате</p>
          </div>
        )}

        {roomMessages.map((msg, idx) => {
          const msgDate = new Date(msg.created_at).toDateString();
          let dateSep = null;
          if (msgDate !== lastDate) {
            lastDate = msgDate;
            dateSep = (
              <div key={`sep-${msgDate}`} className="message-date-separator motion-date-separator">
                <span className="message-date-separator__label">{formatDateLabel(msg.created_at)}</span>
              </div>
            );
          }
          return (
            <div key={msg.id} className="motion-message-enter" style={{ "--motion-index": idx % 10 } as CSSProperties}>
              {dateSep}
              <MessageItem message={msg} showHeader={shouldShowHeader(msg, idx)} onReply={onReply} />
            </div>
          );
        })}

        <TypingIndicator roomId={roomId} />
        <div ref={bottomRef} className="h-4" />
      </div>

      {showScrollBtn && (
        <button
          onClick={() => scrollToBottom(true)}
          className="absolute flex items-center gap-2 rounded-full font-semibold shadow-lg transition-all animate-scale-in"
          style={{
            bottom: 20,
            right: 24,
            padding: unreadCount > 0 ? "8px 16px 8px 12px" : "10px",
            background: "linear-gradient(135deg, var(--purple), #6366F1)",
            color: "white",
            border: "none",
            boxShadow: "0 4px 24px rgba(129,140,248,0.55)",
            zIndex: 10,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "linear-gradient(135deg, var(--purple-light), var(--purple))";
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow = "0 8px 32px rgba(129,140,248,0.7)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "linear-gradient(135deg, var(--purple), #6366F1)";
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 4px 24px rgba(129,140,248,0.55)";
          }}
        >
          <ArrowDown className="w-4 h-4 flex-shrink-0" />
          {unreadCount > 0 && (
            <span className="font-bold" style={{ fontSize: 13 }}>
              {unreadCount > 99 ? "99+" : unreadCount} новых
            </span>
          )}
        </button>
      )}
    </div>
  );
}
