import { useEffect, useRef, useCallback, useState, type CSSProperties } from "react";
import { Loader2, ArrowDown, MessageSquare, Plus } from "lucide-react";
import { cn } from "@/utils/cn";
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

  // Scroll-to-bottom button state
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Track whether user is near the bottom
  const isNearBottomRef = useRef(true);
  // Previous message count to detect new arrivals
  const prevMsgCountRef = useRef(0);
  // Debounce markRead timer
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const roomMessages = messages[roomId] || [];

  const scheduleMarkRead = useCallback(() => {
    if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = setTimeout(() => {
      messagesApi.markRead(roomId).catch(() => {});
    }, 600);
  }, [roomId]);

  const isNearBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  const scrollToBottom = useCallback((smooth = false) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
    setShowScrollBtn(false);
    setUnreadCount(0);
  }, []);

  // Subscribe to WebSocket room events
  useEffect(() => {
    subscribe(roomId);
    return () => { unsubscribe(roomId); };
  }, [roomId]);

  // Load messages when room changes + mark room as read
  useEffect(() => {
    setLoading(true);
    setUnreadCount(0);
    setShowScrollBtn(false);
    isNearBottomRef.current = true;
    prevMsgCountRef.current = 0;
    // Mark room read immediately on open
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
      // Mark read on unmount so last_read_at covers all viewed messages
      if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
      messagesApi.markRead(roomId).catch(() => {});
    };
  }, [roomId]);

  // When new messages arrive
  useEffect(() => {
    const currentCount = roomMessages.length;
    const prevCount = prevMsgCountRef.current;

    if (currentCount > prevCount) {
      const newMsgs = currentCount - prevCount;
      if (isNearBottomRef.current) {
        // User is near bottom — auto-scroll and mark as read
        scrollToBottom(true);
        scheduleMarkRead();
      } else {
        // User scrolled up — show badge
        setUnreadCount((c) => c + newMsgs);
        setShowScrollBtn(true);
      }
    }
    prevMsgCountRef.current = currentCount;
  }, [roomMessages.length]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || roomMessages.length === 0) return;
    const oldest = roomMessages[0];
    setLoading(true);
    try {
      const data = await messagesApi.getMessages(roomId, 50, oldest.id);
      const msgs = Array.isArray(data) ? data : data.messages ?? [];
      if (msgs.length > 0) prependMessages(roomId, msgs, msgs.length >= 50, null);
      if (msgs.length < 50) setHasMore(false);
    } catch {}
    finally { setLoading(false); }
  }, [hasMore, loading, roomMessages, roomId, prependMessages]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    // Load more when near top
    if (el.scrollTop < 120) loadMore();
    // Track near-bottom state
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
      {/* Scrollable messages */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto py-4 scrollbar-hide"
        style={{ background: "transparent" }}>

        {hasMore && (
          <div className="flex justify-center py-3">
            <button onClick={loadMore} className="btn btn-ghost btn-sm gap-1.5">
              {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : "↑ Загрузить ранее"}
            </button>
          </div>
        )}

        {roomMessages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full py-16 animate-fade-in">
              <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
              style={{ background: "rgba(129,140,248,0.08)", border: "1px solid rgba(129,140,248,0.12)" }}>
              <MessageSquare className="w-7 h-7" strokeWidth={1} style={{ color: "rgba(129,140,248,0.6)" }} />
            </div>
            <p className="font-semibold mb-1.5" style={{ fontSize: 14, color: "var(--t2)" }}>
              Начните общение!
            </p>
            <p style={{ fontSize: 13, color: "var(--t3)" }}>
              Напишите первое сообщение в чате
            </p>
          </div>
        )}

        {roomMessages.map((msg, idx) => {
          const msgDate = new Date(msg.created_at).toDateString();
          let dateSep = null;
          if (msgDate !== lastDate) {
            lastDate = msgDate;
            dateSep = (
              <div key={`sep-${msgDate}`} className="motion-date-separator flex items-center gap-4 mx-6 my-6">
                <div className="flex-1 h-px" style={{ background: "var(--divider)" }} />
                <span
                  className="font-medium px-3 py-1 rounded-full select-none"
                  style={{
                    fontSize: 11,
                    color: "var(--t3)",
                    background: "rgba(129,140,248,0.06)",
                    border: "1px solid rgba(129,140,248,0.1)",
                    letterSpacing: "0.3px",
                  }}>
                  {formatDateLabel(msg.created_at)}
                </span>
                <div className="flex-1 h-px" style={{ background: "var(--divider)" }} />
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

      {/* Scroll-to-bottom button */}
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
          }}>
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
