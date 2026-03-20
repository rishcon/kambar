import { useState, useRef, useCallback, useEffect, useMemo, type CSSProperties, type Ref } from "react";
import { createPortal } from "react-dom";
import {
  Send,
  X,
  Paperclip,
  Smile,
  CornerUpLeft,
  Mic,
  FileText,
  Pencil,
  Loader2,
  Expand,
  Download,
  Plus,
  BarChart2,
} from "lucide-react";
import { toast } from "sonner";
import { messagesApi } from "@/api/messages";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useChatStore } from "@/store/chatStore";
import { formatFileSize } from "@/utils/format";
import { applyMention, getActiveMention, type MentionCandidate } from "@/utils/mentions";
import { GifPicker } from "./GifPicker";
import { EmojiPicker } from "./EmojiPicker";
import { CreatePollModal } from "./CreatePollModal";
import type { Message } from "@/types/models";

interface MessageInputProps {
  roomId: string;
  roomName: string;
  mentionUsers?: MentionCandidate[];
  replyTo?: Message | null;
  onCancelReply?: () => void;
}

const TYPING_THROTTLE = 3000;

export function MessageInput({ roomId, roomName, mentionUsers = [], replyTo, onCancelReply }: MessageInputProps) {
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showGif, setShowGif] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showPendingPreview, setShowPendingPreview] = useState(false);
  const [caretIndex, setCaretIndex] = useState(0);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);
  const [dismissedMentionKey, setDismissedMentionKey] = useState<string | null>(null);
  const { addMessage } = useChatStore();
  const { sendTypingStart, sendTypingStop } = useWebSocket();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachButtonRef = useRef<HTMLButtonElement>(null);
  const gifButtonRef = useRef<HTMLButtonElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);

  const activeMention = useMemo(
    () => getActiveMention(content, caretIndex),
    [content, caretIndex],
  );

  const filteredMentionUsers = useMemo(() => {
    if (!activeMention) return [];
    const query = activeMention.query.trim().toLowerCase();
    const seen = new Set<string>();
    return mentionUsers
      .filter((candidate) => {
        if (!candidate.username || seen.has(candidate.id)) return false;
        seen.add(candidate.id);
        if (!query) return true;
        return (
          candidate.username.toLowerCase().includes(query) ||
          candidate.nickname.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const aStarts = a.username.toLowerCase().startsWith(query) ? 0 : 1;
        const bStarts = b.username.toLowerCase().startsWith(query) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return a.username.localeCompare(b.username);
      })
      .slice(0, 6);
  }, [activeMention, mentionUsers]);

  const mentionKey = activeMention ? `${activeMention.start}:${activeMention.query}` : null;
  const mentionOpen = focused && !!activeMention && filteredMentionUsers.length > 0 && dismissedMentionKey !== mentionKey;

  const stopTyping = useCallback(() => {
    if (isTyping.current) {
      isTyping.current = false;
      sendTypingStop(roomId);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
  }, [roomId, sendTypingStop]);

  useEffect(() => {
    if (!pendingFile || !pendingFile.type.startsWith("image/")) {
      setPendingPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    const objectUrl = URL.createObjectURL(pendingFile);
    setPendingPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    return () => URL.revokeObjectURL(objectUrl);
  }, [pendingFile]);

  useEffect(() => () => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
  }, [pendingPreviewUrl]);

  useEffect(() => {
    setActiveMentionIndex(0);
    setDismissedMentionKey(null);
  }, [mentionKey, roomId]);

  const clearPendingFile = useCallback(() => {
    setPendingFile(null);
    setUploadProgress(0);
    setShowPendingPreview(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const resetComposer = () => {
    setContent("");
    setCaretIndex(0);
    setActiveMentionIndex(0);
    setDismissedMentionKey(null);
    clearPendingFile();
    stopTyping();
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const syncTextareaMetrics = useCallback((element: HTMLTextAreaElement) => {
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
    setCaretIndex(element.selectionStart ?? 0);
  }, []);

  const handleMentionSelect = useCallback((candidate: MentionCandidate) => {
    if (!textareaRef.current || !activeMention) return;
    const next = applyMention(content, activeMention, candidate.username);
    setContent(next.value);
    setCaretIndex(next.caret);
    setDismissedMentionKey(null);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(next.caret, next.caret);
      syncTextareaMetrics(textareaRef.current);
    });
  }, [activeMention, content, syncTextareaMetrics]);

  const handleSend = useCallback(async () => {
    const trimmed = content.trim();
    if ((!trimmed && !pendingFile) || sending) return;

    const previousContent = content;
    const previousFile = pendingFile;

    setSending(true);
    setUploadProgress(previousFile ? 0 : 100);
    resetComposer();

    try {
      const msg = previousFile
        ? await messagesApi.uploadFile(
            roomId,
            previousFile,
            trimmed,
            replyTo?.id,
            (percent) => setUploadProgress(percent),
          )
        : await messagesApi.sendMessage(roomId, trimmed, replyTo?.id);
      addMessage(msg);
      onCancelReply?.();
      setUploadProgress(0);
    } catch {
      toast.error(previousFile ? "Не удалось отправить вложение" : "Не удалось отправить сообщение");
      setContent(previousContent);
      setPendingFile(previousFile);
      setUploadProgress(0);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }, [content, pendingFile, sending, roomId, replyTo, addMessage, onCancelReply, stopTyping, clearPendingFile]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    setDismissedMentionKey(null);
    if (!isTyping.current) {
      isTyping.current = true;
      sendTypingStart(roomId);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      isTyping.current = false;
      sendTypingStop(roomId);
    }, TYPING_THROTTLE);
    syncTextareaMetrics(e.target);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionOpen) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveMentionIndex((current) => (current + 1) % filteredMentionUsers.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveMentionIndex((current) => (current - 1 + filteredMentionUsers.length) % filteredMentionUsers.length);
        return;
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        handleMentionSelect(filteredMentionUsers[activeMentionIndex] ?? filteredMentionUsers[0]);
        return;
      }
      if (e.key === "Escape" && mentionKey) {
        e.preventDefault();
        setDismissedMentionKey(mentionKey);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setUploadProgress(0);
  };

  const handleSendGif = useCallback(async (gifUrl: string) => {
    setSending(true);
    try {
      const msg = await messagesApi.sendMessage(roomId, gifUrl, undefined);
      addMessage(msg);
    } catch {
      toast.error("Не удалось отправить гифку");
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }, [roomId, addMessage]);

  const handleSendPoll = useCallback(async (question: string, options: string[]) => {
    setSending(true);
    setShowPollModal(false);
    try {
      const msg = await messagesApi.sendMessage(roomId, "", undefined, { question, options });
      addMessage(msg);
    } catch {
      toast.error("Не удалось создать опрос");
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }, [roomId, addMessage]);

  const canSend = (!!content.trim() || !!pendingFile) && !sending;
  const isImagePending = pendingFile?.type.startsWith("image/");

  return (
    <div className="composer-shell motion-rise flex-shrink-0 px-4 pb-5 pt-2 bg-transparent md:px-6" style={{ "--motion-index": 2 } as CSSProperties}>
      {replyTo && (
        <div className="message-reply-bar">
          <CornerUpLeft className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "var(--t2)" }} />
          <div className="message-reply-bar__line" />
          <div className="flex-1 min-w-0">
            <p className="message-reply-bar__author">{replyTo.author.nickname}</p>
            <p className="message-reply-bar__content">{replyTo.content}</p>
          </div>
          <button onClick={onCancelReply} className="btn-icon flex-shrink-0" style={{ width: 28, height: 28 }}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pendingFile && (
        <div
          className="rounded-[26px] border border-white/10 bg-[linear-gradient(180deg,rgba(58,60,72,0.92),rgba(42,44,56,0.92))] p-3 shadow-[0_18px_38px_rgba(0,0,0,0.22)]"
          style={{ borderRadius: replyTo ? "0 0 26px 26px" : "26px" }}
        >
          {isImagePending && pendingPreviewUrl ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-black/10">
                <button
                  type="button"
                  onClick={() => setShowPendingPreview(true)}
                  className="group relative block h-[180px] w-[160px] overflow-hidden bg-black/10 sm:h-[208px] sm:w-[186px]"
                >
                  <img src={pendingPreviewUrl} alt={pendingFile.name} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/18" />
                  <div className="absolute right-2 top-2 flex items-center gap-1.5">
                    <span className="rounded-xl border border-white/12 bg-[rgba(31,34,49,0.92)] px-2 py-1 text-[10px] font-semibold text-white/88 backdrop-blur-md">
                      {formatFileSize(pendingFile.size)}
                    </span>
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                    <span className="truncate rounded-xl border border-white/12 bg-[rgba(31,34,49,0.92)] px-2.5 py-1 text-[11px] font-medium text-white/88 backdrop-blur-md">
                      {pendingFile.name}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-[rgba(31,34,49,0.92)] text-white/85 backdrop-blur-md">
                      <Expand className="h-4 w-4" />
                    </span>
                  </div>
                  {sending && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[rgba(7,10,18,0.52)] backdrop-blur-[2px]">
                      <Loader2 className="mb-2 h-5 w-5 animate-spin text-[#8decff]" />
                      <span className="text-xs font-medium text-white/92">Загрузка {uploadProgress}%</span>
                    </div>
                  )}
                </button>

                <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-xl border border-white/10 bg-[rgba(41,44,57,0.88)] p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-white/82 transition-colors hover:bg-white/10 hover:text-white"
                    title="Заменить"
                    disabled={sending}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={clearPendingFile}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#ff9da4] transition-colors hover:bg-white/10"
                    title="Убрать"
                    disabled={sending}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-w-[220px] flex-1">
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/42">
                  Вложение
                </p>
                <p className="truncate text-sm font-semibold text-white/92">{pendingFile.name}</p>
                <p className="mt-1 text-xs text-white/48">
                  Изображение будет отправлено отдельным сообщением. При желании можно добавить подпись.
                </p>
                {sending && (
                  <div className="mt-4">
                     <div className="mb-2 flex items-center justify-between text-xs text-white/56">
                      <span>Загрузка файла</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/8">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#69ddff,#8b7bff)] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
             <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/10 bg-white/6 text-[#8decff]">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white/92">{pendingFile.name}</p>
                <p className="mt-1 text-xs text-white/48">
                  {[pendingFile.type || "Файл", formatFileSize(pendingFile.size)].join(" · ")}
                </p>
                {sending && (
                  <div className="mt-3">
                    <div className="mb-2 flex items-center justify-between text-xs text-white/56">
                      <span>Загрузка файла</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/8">
                      <div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#69ddff,#8b7bff)] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-white/78 transition-colors hover:bg-white/10 hover:text-white"
                  title="Заменить"
                  disabled={sending}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={clearPendingFile}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-[#ff9da4] transition-colors hover:bg-white/10"
                  title="Убрать"
                  disabled={sending}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div
        className={replyTo || pendingFile ? "message-composer message-composer--attached" : "message-composer"}
        data-focused={focused ? "true" : "false"}
      >
        <div className="flex items-center gap-1 flex-shrink-0 relative">
          <IBtn buttonRef={attachButtonRef} onClick={() => { setShowAttachmentMenu((v) => !v); setShowGif(false); setShowEmoji(false); }} title="Действия" disabled={sending} active={showAttachmentMenu}>
            <Plus className="w-[19px] h-[19px]" />
          </IBtn>
          {showAttachmentMenu && (
            <AttachmentMenu
              anchorRef={attachButtonRef}
              onClose={() => setShowAttachmentMenu(false)}
              onSelectFile={() => { setShowAttachmentMenu(false); fileInputRef.current?.click(); }}
              onSelectPoll={() => { setShowAttachmentMenu(false); setShowPollModal(true); }}
            />
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileSelect}
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.zip"
        />

        <div className="message-composer__editor">
          {mentionOpen && (
            <div className="mention-picker" role="listbox" aria-label="Подсказки упоминаний">
              {filteredMentionUsers.map((candidate, index) => (
                <button
                  key={candidate.id}
                  type="button"
                  className="mention-picker__item"
                  data-active={index === activeMentionIndex ? "true" : "false"}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    handleMentionSelect(candidate);
                  }}
                >
                  <div className="mention-picker__avatar">
                    {candidate.avatarUrl ? (
                      <img src={candidate.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span>{candidate.nickname.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="mention-picker__name">{candidate.nickname}</p>
                    <p className="mention-picker__meta">@{candidate.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onClick={(e) => syncTextareaMetrics(e.currentTarget)}
            onKeyUp={(e) => syncTextareaMetrics(e.currentTarget)}
            onSelect={(e) => syncTextareaMetrics(e.currentTarget)}
            placeholder={pendingFile ? "Добавьте подпись при желании..." : `Написать в #${roomName || "чат"}...`}
            rows={1}
            disabled={sending}
            className="message-composer__textarea"
          />
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 relative">
          <IBtn buttonRef={gifButtonRef} onClick={() => { setShowGif((v) => !v); setShowEmoji(false); setShowAttachmentMenu(false); }} title="GIF" active={showGif}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.04em", lineHeight: 1 }}>GIF</span>
          </IBtn>
          {showGif && <GifPicker anchorRef={gifButtonRef} onSelect={handleSendGif} onClose={() => setShowGif(false)} />}
          <IBtn buttonRef={emojiButtonRef} onClick={() => { setShowEmoji((v) => !v); setShowGif(false); setShowAttachmentMenu(false); }} title="Эмодзи" active={showEmoji}>
            <Smile className="w-[17px] h-[17px]" />
          </IBtn>
          {showEmoji && (
            <EmojiPicker
              anchorRef={emojiButtonRef}
              onSelect={(emoji) => {
                setContent((prev) => prev + emoji);
                setCaretIndex((prev) => prev + emoji.length);
                textareaRef.current?.focus();
              }}
              onClose={() => setShowEmoji(false)}
            />
          )}

          {canSend ? (
            <button onClick={handleSend} disabled={!canSend} title="Отправить (Enter)" className="message-composer__action message-composer__action--send">
              <Send className="w-[15px] h-[15px]" />
            </button>
          ) : (
            <button title="Голосовое сообщение" className="message-composer__action message-composer__action--mic">
              <Mic className="w-[16px] h-[16px]" />
            </button>
          )}
        </div>
      </div>

      {showPendingPreview && pendingPreviewUrl && pendingFile && (
        <PendingImageViewer
          src={pendingPreviewUrl}
          name={pendingFile.name}
          onClose={() => setShowPendingPreview(false)}
        />
      )}

      {showPollModal && (
        <CreatePollModal
          isOpen={showPollModal}
          onClose={() => setShowPollModal(false)}
          onSubmit={handleSendPoll}
        />
      )}
    </div>
  );
}

function IBtn({
  children,
  onClick,
  title,
  disabled,
  active,
  buttonRef,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  disabled?: boolean;
  active?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      onClick={onClick}
      title={title}
      disabled={disabled}
      className="message-composer__icon-btn"
      data-active={active ? "true" : "false"}
    >
      {children}
    </button>
  );
}

function PendingImageViewer({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[rgba(3,5,10,0.88)] px-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="relative w-full max-w-7xl" onClick={(event) => event.stopPropagation()}>
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          <a
            href={src}
            download={name}
            className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] px-4 text-sm font-medium text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
            title="Скачать"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Скачать</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
            title="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-hidden rounded-[32px] border border-white/10 bg-[rgba(8,10,17,0.82)] shadow-[0_40px_90px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white/92">Предпросмотр изображения</p>
              <p className="truncate text-xs text-white/42">{name}</p>
            </div>
          </div>
          <div className="flex max-h-[84vh] items-center justify-center p-4">
            <img src={src} alt={name} className="max-h-[80vh] max-w-full rounded-[18px] object-contain" />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function AttachmentMenu({ anchorRef, onClose, onSelectFile, onSelectPoll }: { anchorRef: React.RefObject<HTMLButtonElement>; onClose: () => void; onSelectFile: () => void; onSelectPoll: () => void; }) {
  useEffect(() => {
    const r = (e: MouseEvent) => {
      if (anchorRef.current && anchorRef.current.contains(e.target as Node)) return;
      const el = document.getElementById("attachment-menu");
      if (el && !el.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", r);
    return () => document.removeEventListener("mousedown", r);
  }, [anchorRef, onClose]);

  if (!anchorRef.current) return null;
  const rect = anchorRef.current.getBoundingClientRect();

  return createPortal(
    <div
      id="attachment-menu"
      className="fixed z-[100] animate-in fade-in zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-95"
      style={{
        bottom: window.innerHeight - rect.top + 8,
        left: rect.left,
        width: 220,
        background: "linear-gradient(180deg, rgba(43,44,53,0.94), rgba(28,29,36,0.97))",
        backdropFilter: "blur(34px) saturate(160%)",
        WebkitBackdropFilter: "blur(34px) saturate(160%)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 16,
        padding: 6,
        boxShadow: "0 10px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
      }}
    >
      <button
        onClick={onSelectFile}
        className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white mb-1"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(86,228,255,0.1)] text-[#8decff]">
          <FileText className="h-4 w-4" />
        </div>
        Загрузить файл
      </button>
      <button
        onClick={onSelectPoll}
        className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(145,155,255,0.1)] text-[#919bff]">
          <BarChart2 className="h-4 w-4" />
        </div>
        Создать опрос
      </button>
    </div>,
    document.body
  );
}
