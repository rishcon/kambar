import { useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import type { WSEvent } from "@/types/ws";
import type { Message, Room } from "@/types/models";
import { tokenizeMentions } from "@/utils/mentions";

const _wsBase = import.meta.env.VITE_WS_URL ?? "";
const WS_URL = _wsBase || `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
const RECONNECT_DELAY = 3000;
const MAX_RECONNECT_ATTEMPTS = 10;
const HEARTBEAT_INTERVAL = 30000;

let globalWs: WebSocket | null = null;
let reconnectAttempts = 0;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<(event: WSEvent) => void>();

// Track currently subscribed rooms so we can re-subscribe on reconnect
const subscribedRooms = new Set<string>();

// Queue of messages to send when WS opens
const pendingMessages: string[] = [];

// Timestamp when last connection was attempted
let lastConnectAttempt = 0;

function getLatestToken(): string | null {
  // Always read from localStorage directly to get the most up-to-date token
  // (API client refreshes token in localStorage, Zustand store may lag)
  return localStorage.getItem("access_token");
}

function sendRaw(data: object) {
  const json = JSON.stringify(data);
  if (globalWs?.readyState === WebSocket.OPEN) {
    globalWs.send(json);
  } else {
    pendingMessages.push(json);
  }
}

async function tryRefreshToken(): Promise<boolean> {
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) return false;
  try {
    const API_URL = import.meta.env.VITE_API_URL ?? "";
    const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    localStorage.setItem("access_token", data.access_token);
    localStorage.setItem("refresh_token", data.refresh_token);
    // Update Zustand store
    const { useAuthStore } = await import("@/store/authStore");
    useAuthStore.getState().setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

// Module-level ref to always dispatch to the latest handler
let dispatchEvent: ((event: WSEvent) => void) | null = null;

// Find parent groupId from a roomId by scanning the rooms map
function findGroupIdByRoomId(roomId: string, rooms: Record<string, Room[]>): string | null {
  for (const [groupId, roomList] of Object.entries(rooms)) {
    if (roomList.some((r) => r.id === roomId)) return groupId;
  }
  return null;
}

// Notification sound: try both HTMLAudio and AudioContext because browser
// autoplay/media policies differ and one API can succeed where the other fails.
let notifCtx: AudioContext | null = null;
let notifBuffer: AudioBuffer | null = null;
let notifBufferPromise: Promise<AudioBuffer | null> | null = null;
let unlockListenersAttached = false;
const MESSAGE_NOTIFICATION_SOUND = "/sounds/message-notification.mp3";

function createNotifAudioEl(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  const audio = new Audio(MESSAGE_NOTIFICATION_SOUND);
  audio.preload = "auto";
  audio.volume = 1;
  return audio;
}

function ensureNotifContext(): AudioContext | null {
  try {
    if (!notifCtx) notifCtx = new AudioContext();
    return notifCtx;
  } catch {
    return null;
  }
}

async function loadNotifBuffer(): Promise<AudioBuffer | null> {
  if (notifBuffer) return notifBuffer;
  if (notifBufferPromise) return notifBufferPromise;

  notifBufferPromise = (async () => {
    const ctx = ensureNotifContext();
    if (!ctx) return null;
    try {
      const response = await fetch(MESSAGE_NOTIFICATION_SOUND, { cache: "force-cache" });
      if (!response.ok) return null;
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      notifBuffer = decoded;
      return decoded;
    } catch {
      return null;
    }
  })();

  return notifBufferPromise;
}

function unlockNotificationAudio() {
  const el = createNotifAudioEl();
  if (el) {
    const previousVolume = el.volume;
    el.volume = 0;
    void el.play()
      .then(() => {
        el.pause();
        el.currentTime = 0;
      })
      .catch(() => {})
      .finally(() => {
        el.volume = previousVolume;
      });
  }

  const ctx = ensureNotifContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  void loadNotifBuffer();
}

function attachAudioUnlockListeners() {
  if (unlockListenersAttached || typeof window === "undefined") return;
  unlockListenersAttached = true;

  const unlock = () => {
    unlockNotificationAudio();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    window.removeEventListener("touchstart", unlock);
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  window.addEventListener("touchstart", unlock, { passive: true });
}

function playNotificationSound() {
  const fallbackBeep = () => {
    const ctx = ensureNotifContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.connect(g1); g1.connect(ctx.destination);
    osc1.frequency.value = 830;
    osc1.type = "sine";
    g1.gain.setValueAtTime(0, t);
    g1.gain.linearRampToValueAtTime(0.10, t + 0.02);
    g1.gain.linearRampToValueAtTime(0, t + 0.12);
    osc1.start(t); osc1.stop(t + 0.15);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.connect(g2); g2.connect(ctx.destination);
    osc2.frequency.value = 590;
    osc2.type = "sine";
    g2.gain.setValueAtTime(0, t + 0.08);
    g2.gain.linearRampToValueAtTime(0.07, t + 0.10);
    g2.gain.linearRampToValueAtTime(0, t + 0.22);
    osc2.start(t + 0.08); osc2.stop(t + 0.25);
  };

  const el = createNotifAudioEl();
  if (el) {
    try {
      el.currentTime = 0;
      void el.play().catch(() => {
        void loadNotifBuffer().then((buffer) => {
          const context = ensureNotifContext();
          if (!context || !buffer) {
            fallbackBeep();
            return;
          }
          try {
            const source = context.createBufferSource();
            const gain = context.createGain();
            gain.gain.value = 1;
            source.buffer = buffer;
            source.connect(gain);
            gain.connect(context.destination);
            source.start(0);
          } catch {
            fallbackBeep();
          }
        });
      });
      return;
    } catch {}
  }

  const ctx = ensureNotifContext();
  if (!ctx) {
    fallbackBeep();
    return;
  }

  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  void loadNotifBuffer().then((buffer) => {
    const context = ensureNotifContext();
    if (!context || !buffer) {
      fallbackBeep();
      return;
    }
    try {
      const source = context.createBufferSource();
      const gain = context.createGain();
      gain.gain.value = 1;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(context.destination);
      source.start(0);
    } catch {
      fallbackBeep();
    }
  });
}

function messageMentionsUser(message: Message, username: string | null | undefined) {
  if (!message.content || !username) return false;
  const normalized = username.toLowerCase();
  return tokenizeMentions(message.content).some(
    (token) => token.type === "mention" && token.username.toLowerCase() === normalized,
  );
}

export function useWebSocket() {
  const { isAuthenticated } = useAuthStore();
  const {
    addMessage, updateMessage, deleteMessage,
    setTyping, setUserStatus, updateMessageReaction,
    incrementUnread, incrementMention, updatePollVote
  } = useChatStore();

  // Keep a stable ref to the event handler so onmessage always uses the latest version
  const handleEventRef = useRef<(event: WSEvent) => void>(() => {});

  const handleEvent = useCallback((event: WSEvent) => {
    switch (event.type) {
      case "message.new": {
        const msg = event.payload as unknown as Message;
        addMessage(msg);
        const state = useChatStore.getState();
        const me = useAuthStore.getState().user;
        const myId = me?.id;
        if (msg.author?.id !== myId) {
          const isMention = messageMentionsUser(msg, me?.username);
          if (msg.room_id !== state.activeRoomId) {
            const groupId = findGroupIdByRoomId(msg.room_id, state.rooms)
              ?? (event.payload as Record<string, unknown>)?.group_id as string | null;
            if (groupId) {
              incrementUnread(groupId);
              if (isMention) incrementMention(groupId);
            }
            playNotificationSound();
            if (isMention) {
              toast("@ упоминание", {
                description: `${msg.author.nickname}: ${msg.content ?? "Вас отметили в сообщении"}`,
              });
            }
          }
        }
        break;
      }
      case "message.edit":
        updateMessage(event.payload as unknown as Message);
        break;
      case "message.delete": {
        const p = event.payload as { id: string; room_id: string };
        deleteMessage(p.id, p.room_id);
        break;
      }
      case "typing.start": {
        const p = event.payload as { user_id: string; username?: string; room_id: string };
        setTyping(p.user_id, p.username || "", p.room_id, true);
        setTimeout(() => setTyping(p.user_id, "", p.room_id, false), 5000);
        break;
      }
      case "typing.stop": {
        const p = event.payload as { user_id: string; room_id: string };
        setTyping(p.user_id, "", p.room_id, false);
        break;
      }
      case "presence.update": {
        const p = event.payload as { user_id: string; status: string };
        setUserStatus(p.user_id, p.status);
        break;
      }
      case "reaction.add": {
        const p = event.payload as { message_id: string; room_id: string; emoji: string; user_id: string };
        updateMessageReaction(p.message_id, p.room_id || "", p.emoji, p.user_id, true);
        break;
      }
      case "reaction.remove": {
        const p = event.payload as { message_id: string; room_id: string; emoji: string; user_id: string };
        updateMessageReaction(p.message_id, p.room_id || "", p.emoji, p.user_id, false);
        break;
      }
      case "poll.vote": {
        const p = event.payload as { room_id: string; poll_id: string; option_id: string | null; previous_option_id: string | null; user: { id: string; username: string; nickname: string; avatar_url: string | null } };
        updatePollVote(p.room_id, p.poll_id, p.option_id, p.previous_option_id, p.user?.id, p.user);
        break;
      }
    }
    listeners.forEach((fn) => fn(event));
  }, [addMessage, updateMessage, deleteMessage, setTyping, setUserStatus, updateMessageReaction, incrementUnread, incrementMention, updatePollVote]);

  // Always update the ref to point to the latest handler
  handleEventRef.current = handleEvent;

  // Register as the global dispatcher so the single WS connection uses the latest handler
  useEffect(() => {
    dispatchEvent = (event: WSEvent) => handleEventRef.current(event);
  }, []);

  useEffect(() => {
    attachAudioUnlockListeners();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (globalWs?.readyState === WebSocket.OPEN || globalWs?.readyState === WebSocket.CONNECTING) return;

    function connect() {
      const token = getLatestToken();
      if (!token) return;
      if (globalWs?.readyState === WebSocket.OPEN || globalWs?.readyState === WebSocket.CONNECTING) return;

      lastConnectAttempt = Date.now();
      const url = `${WS_URL}/ws?token=${token}`;
      globalWs = new WebSocket(url);

      globalWs.onopen = () => {
        reconnectAttempts = 0;

        // Flush pending messages
        while (pendingMessages.length > 0) {
          const msg = pendingMessages.shift()!;
          globalWs?.send(msg);
        }

        // Re-subscribe to all rooms after reconnect
        for (const roomId of subscribedRooms) {
          globalWs?.send(JSON.stringify({ type: "subscribe", payload: { room_id: roomId } }));
        }

        // Heartbeat
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        heartbeatTimer = setInterval(() => {
          if (globalWs?.readyState === WebSocket.OPEN) {
            globalWs.send(JSON.stringify({ type: "ping" }));
          }
        }, HEARTBEAT_INTERVAL);
      };

      // Use the module-level dispatcher so we always call the latest handleEvent
      globalWs.onmessage = (e) => {
        try {
          const event: WSEvent = JSON.parse(e.data);
          dispatchEvent?.(event);
        } catch {}
      };

      globalWs.onclose = async () => {
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        globalWs = null;

        const elapsed = Date.now() - lastConnectAttempt;
        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return;

        // Fast close (<2s) = likely auth error → try refresh first
        if (elapsed < 2000) {
          const refreshed = await tryRefreshToken();
          if (!refreshed) {
            const { useAuthStore } = await import("@/store/authStore");
            useAuthStore.getState().logout();
            window.location.href = "/login";
            return;
          }
          setTimeout(connect, 500);
          return;
        }

        reconnectAttempts++;
        setTimeout(connect, RECONNECT_DELAY * Math.min(reconnectAttempts, 5));
      };

      globalWs.onerror = () => {
        globalWs?.close();
      };
    }

    connect();

    return () => {
      // Keep global connection alive on unmount
    };
  }, [isAuthenticated]);

  const subscribe = useCallback((roomId: string) => {
    subscribedRooms.add(roomId);
    sendRaw({ type: "subscribe", payload: { room_id: roomId } });
  }, []);

  const unsubscribe = useCallback((roomId: string) => {
    subscribedRooms.delete(roomId);
    sendRaw({ type: "unsubscribe", payload: { room_id: roomId } });
  }, []);

  const sendTypingStart = useCallback((roomId: string) => {
    sendRaw({ type: "typing.start", payload: { room_id: roomId } });
  }, []);

  const sendTypingStop = useCallback((roomId: string) => {
    sendRaw({ type: "typing.stop", payload: { room_id: roomId } });
  }, []);

  const sendSignal = useCallback((targetUserId: string, signalType: string, data: unknown, roomId: string) => {
    sendRaw({ type: "webrtc.signal", payload: { target_user_id: targetUserId, signal_type: signalType, data, room_id: roomId } });
  }, []);

  const send = useCallback((data: object) => {
    sendRaw(data);
  }, []);

  const addListener = useCallback((fn: (event: WSEvent) => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  return { send, subscribe, unsubscribe, sendTypingStart, sendTypingStop, sendSignal, addListener };
}
