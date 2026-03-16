import { useEffect, useCallback, useRef } from "react";
import { useChatStore } from "@/store/chatStore";
import { messagesApi } from "@/api/messages";
import { useWebSocket } from "./useWebSocket";

export function useMessages(roomId: string | null) {
  const { messages, hasMore, nextCursor, setMessages, prependMessages } = useChatStore();
  const { subscribe, unsubscribe } = useWebSocket();
  const loadingRef = useRef(false);
  // Debounce markRead so rapid incoming messages don't spam the server
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const roomMessages = roomId ? (messages[roomId] || []) : [];
  const roomHasMore = roomId ? (hasMore[roomId] ?? false) : false;

  const scheduleMarkRead = useCallback(() => {
    if (!roomId) return;
    if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = setTimeout(() => {
      messagesApi.markRead(roomId).catch(() => {});
    }, 800);
  }, [roomId]);

  const loadMessages = useCallback(async () => {
    if (!roomId || loadingRef.current) return;
    loadingRef.current = true;
    try {
      const data = await messagesApi.getMessages(roomId, 50);
      setMessages(roomId, data.messages, data.has_more, data.next_cursor);
    } finally {
      loadingRef.current = false;
    }
  }, [roomId, setMessages]);

  const loadMore = useCallback(async () => {
    if (!roomId || !roomHasMore || loadingRef.current) return;
    const cursor = nextCursor[roomId];
    if (!cursor) return;

    loadingRef.current = true;
    try {
      const data = await messagesApi.getMessages(roomId, 50, cursor);
      prependMessages(roomId, data.messages, data.has_more, data.next_cursor);
    } finally {
      loadingRef.current = false;
    }
  }, [roomId, roomHasMore, nextCursor, prependMessages]);

  // On room open: load messages, subscribe, mark read immediately
  useEffect(() => {
    if (!roomId) return;
    loadMessages();
    subscribe(roomId);
    messagesApi.markRead(roomId).catch(() => {});

    return () => {
      unsubscribe(roomId);
      // Mark read on leave so last_read_at covers all messages seen during this session
      if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
      messagesApi.markRead(roomId).catch(() => {});
    };
  }, [roomId, loadMessages, subscribe, unsubscribe]);

  // When new messages arrive while user is actively viewing this room, refresh last_read_at
  const prevLengthRef = useRef(0);
  useEffect(() => {
    if (!roomId) return;
    const len = roomMessages.length;
    if (len > prevLengthRef.current && prevLengthRef.current > 0) {
      // New messages arrived while viewing — debounce markRead
      scheduleMarkRead();
    }
    prevLengthRef.current = len;
  }, [roomMessages.length, roomId, scheduleMarkRead]);

  return { messages: roomMessages, hasMore: roomHasMore, loadMore };
}
