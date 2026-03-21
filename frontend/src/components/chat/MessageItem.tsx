import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { Edit2, Trash2, Reply, Smile, Download, X, Expand, FileText, BarChart2, CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/utils/cn";
import { formatFileSize } from "@/utils/format";
import { tokenizeMentions } from "@/utils/mentions";
import { messagesApi } from "@/api/messages";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import type { Message, MessageAttachment, Poll } from "@/types/models";
import { EmojiPicker } from "./EmojiPicker";
import { useProfileStore } from "@/store/profileStore";

interface MessageItemProps {
  message: Message;
  showHeader: boolean;
  onReply?: (message: Message) => void;
}

function isGifUrl(content: string): boolean {
  try {
    const url = new URL(content.trim());
    return (
      (url.hostname.includes("giphy.com") || url.hostname.includes("media.giphy.com")) &&
      (url.pathname.endsWith(".gif") || url.pathname.includes("giphy.gif"))
    );
  } catch {
    return false;
  }
}

const LINK_RE = /(?:https?:\/\/|www\.)[^\s<]+/gi;
const TRAILING_PUNCTUATION_RE = /[),.!?:;"'\]]+$/;

function normalizeLinkUrl(value: string) {
  return value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`;
}

function splitTextWithLinks(text: string) {
  const parts: Array<{ type: "text" | "link"; value: string; href?: string }> = [];
  let lastIndex = 0;

  for (const match of text.matchAll(LINK_RE)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const trimmed = raw.replace(TRAILING_PUNCTUATION_RE, "");
    const suffix = raw.slice(trimmed.length);

    if (start > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, start) });
    }

    if (trimmed) {
      parts.push({ type: "link", value: trimmed, href: normalizeLinkUrl(trimmed) });
    }

    if (suffix) {
      parts.push({ type: "text", value: suffix });
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }

  return parts;
}

export function MessageItem({ message, showHeader, onReply }: MessageItemProps) {
  const { user } = useAuthStore();
  const { updateMessage, deleteMessage: storeDelete, activeRoomId, messages } = useChatStore();
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content || "");
  const [hover, setHover] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string } | null>(null);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const reactionButtonRef = useRef<HTMLButtonElement>(null);

  const isOwn = user?.id === message.author.id;
  const isDeleted = message.is_deleted;
  const { openPopover } = useProfileStore();

  const handleAvatarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openPopover(message.author.id, { x: e.clientX, y: e.clientY });
  };
  // Mockup shows "Today, 10:45 AM"
  const timeStr = `Сегодня, ${format(new Date(message.created_at), "HH:mm")}`;
  const repliedMessage = useMemo(
    () => (message.reply_to_id ? (messages[message.room_id] || []).find((item) => item.id === message.reply_to_id) ?? null : null),
    [message.reply_to_id, message.room_id, messages],
  );
  const repliedPreview = useMemo(() => getReplyPreview(repliedMessage), [repliedMessage]);

  const handleEdit = async () => {
    if (!activeRoomId || !editContent.trim()) return;
    try {
      const updated = await messagesApi.editMessage(activeRoomId, message.id, editContent.trim());
      updateMessage(updated);
      setEditing(false);
    } catch {
      toast.error("Не удалось изменить");
    }
  };

  const handleDelete = async () => {
    if (!activeRoomId) return;
    try {
      await messagesApi.deleteMessage(activeRoomId, message.id);
      storeDelete(message.id, message.room_id);
    } catch {
      toast.error("Не удалось удалить");
    }
  };

  const handleReaction = async (emoji: string) => {
    if (!activeRoomId) return;
    const existing = message.reactions.find((r) => r.emoji === emoji);
    try {
      if (existing?.user_reacted) await messagesApi.removeReaction(activeRoomId, message.id, emoji);
      else await messagesApi.addReaction(activeRoomId, message.id, emoji);
      setShowReactionPicker(false);
    } catch {
      toast.error("Ошибка");
    }
  };

  const handlePollVote = async (pollId: string, optionId: string) => {
    if (!activeRoomId) return;
    try {
      await messagesApi.votePoll(activeRoomId, pollId, optionId);
    } catch {
      toast.error("Ошибка при голосовании");
    }
  };

  const hasAttachments = message.attachments.length > 0;
  const shouldShowText = !!message.content && (!hasAttachments || message.content.trim().length > 0);

  if (isDeleted) {
    return (
      <div className={cn("flex px-4 md:px-6", showHeader ? "mt-6" : "mt-1", isOwn ? "justify-end" : "pl-14")}>
        <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm italic text-white/40">
          Сообщение удалено
        </p>
      </div>
    );
  }

  return (
    <>
      <div
        className={cn(
          "group relative flex items-start gap-4 px-4 py-0.5 md:px-6 transition-colors hover:bg-white/[0.04]",
          showHeader ? "mt-4" : "mt-0"
        )}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <div className="w-[42px] shrink-0 self-start text-right pt-[2px]" style={{ visibility: showHeader || hover ? "visible" : "hidden" }}>
          {showHeader ? (
            <button
              className="flex h-[42px] w-[42px] items-center justify-center overflow-hidden rounded-[8px] sm:rounded-full bg-white/5 text-sm font-bold text-white/80 transition-opacity hover:opacity-80 disabled:cursor-default"
              onClick={handleAvatarClick}
              type="button"
            >
              {message.author.avatar_url ? (
                <img src={message.author.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span>{message.author.nickname.slice(0, 2).toUpperCase()}</span>
              )}
            </button>
          ) : (
            <span className="pr-1 text-[11px] font-medium text-white/30 truncate" style={{ opacity: hover ? 1 : 0, transition: "opacity 0.15s" }}>
              {format(new Date(message.created_at), "HH:mm")}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-start pr-8">
          {showHeader && (
            <div className="mb-0.5 flex items-baseline gap-2">
              <button
                type="button"
                className="cursor-pointer border-none bg-transparent p-0 text-[15.5px] font-medium text-[#F2F3F5] hover:underline"
                onClick={handleAvatarClick}
              >
                {message.author.nickname}
              </button>
              <span className="text-[12px] font-medium text-[#949BA4]">{timeStr}</span>
            </div>
          )}

          {message.reply_to_id && (
            <div className="mb-0.5 mt-0 flex items-center gap-1.5 text-[13px] text-[#B5BAC1]">
              <Reply className="h-4 w-4 shrink-0 text-[#4E5058] scale-x-[-1] ml-[-4px]" />
              <img
                src={repliedMessage?.author.avatar_url ?? ""}
                className="h-[16px] w-[16px] rounded-full object-cover"
                alt=""
                style={{ display: repliedMessage?.author.avatar_url ? "block" : "none" }}
              />
              <span className="font-medium text-white/70 hover:underline cursor-pointer">
                @{repliedMessage?.author.nickname || "Пользователь"}
              </span>
              <span className="truncate max-w-[400px] hover:text-white cursor-pointer select-none">
                {repliedPreview}
              </span>
            </div>
          )}

          <div className="w-full">
            {editing ? (
              <div className="mt-1 flex w-full max-w-[600px] flex-col gap-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  autoFocus
                  rows={3}
                  className="resize-none rounded-[8px] border-none bg-[#383A40] p-3 text-[15px] leading-[1.4] text-[#DBDCDD] outline-none focus:ring-1 focus:ring-white/10"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleEdit();
                    }
                    if (e.key === "Escape") setEditing(false);
                  }}
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setEditing(false)} className="rounded-[4px] px-4 py-1.5 text-[14px] font-medium transition-colors hover:underline text-white">Отмена</button>
                  <button onClick={handleEdit} className="rounded-[4px] bg-[#5865F2] px-4 py-1.5 text-[14px] font-medium text-white transition-colors hover:bg-[#4752C4]">Сохранить</button>
                </div>
              </div>
            ) : message.content && isGifUrl(message.content) ? (
              <img
                src={message.content}
                alt="GIF"
                className="mt-1 block max-h-[300px] max-w-full cursor-pointer rounded-[8px] transition-opacity hover:opacity-90"
                onClick={() => setLightboxImage({ src: message.content!, name: "GIF" })}
              />
            ) : (
              shouldShowText && (
                <p className="whitespace-pre-wrap break-words text-[15.5px] font-[400] leading-[1.45] text-[#DBDEE1]">
                  {renderMessageContent(message.content ?? "")}
                  {message.is_edited && <span className="ml-1 text-[11px] text-white/30 hover:text-white/50 cursor-default" title="изменено">(изм.)</span>}
                </p>
              )
            )}

            {message.poll && (
              <PollViewer poll={message.poll} onVote={(optionId) => handlePollVote(message.poll!.id, optionId)} />
            )}

            {message.attachments.map((att) => (
              <Attachment key={att.id} attachment={att} onOpenImage={(src, name) => setLightboxImage({ src, name })} />
            ))}
          </div>

          {message.reactions.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {message.reactions.map((r) => (
                <button
                  key={r.emoji}
                  onClick={() => handleReaction(r.emoji)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[8px] border px-2 py-0.5 text-xs font-semibold transition-all hover:bg-white/10",
                    r.user_reacted ? "border-[#5865F2] bg-[#5865F2]/20 text-[#DBDEE1]" : "border-white/5 bg-[#2B2D31] text-[#B5BAC1]"
                  )}
                >
                  <span className="text-[14px]">{r.emoji}</span>
                  <span>{r.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="absolute -top-3 right-4 z-10 flex items-center gap-1 rounded-[4px] border border-white/5 bg-[#2B2D31] p-0.5 shadow-sm"
          style={{
            opacity: hover || showReactionPicker ? 1 : 0,
            pointerEvents: hover || showReactionPicker ? "auto" : "none",
          }}
        >
          {onReply && (
            <MiniAction title="Ответить" onClick={() => onReply(message)}>
              <Reply className="w-3.5 h-3.5" />
            </MiniAction>
          )}
          <div className="relative">
            <MiniAction buttonRef={reactionButtonRef} title="Реакция" onClick={() => setShowReactionPicker((value) => !value)}>
              <Smile className="w-3.5 h-3.5" />
            </MiniAction>
            {showReactionPicker && (
              <EmojiPicker
                anchorRef={reactionButtonRef}
                onSelect={handleReaction}
                onClose={() => setShowReactionPicker(false)}
              />
            )}
          </div>
          {isOwn && !editing && !hasAttachments && (
            <MiniAction title="Редактировать" onClick={() => setEditing(true)}>
              <Edit2 className="w-3.5 h-3.5" />
            </MiniAction>
          )}
          {isOwn && (
            <MiniAction title="Удалить" onClick={handleDelete} danger>
              <Trash2 className="w-3.5 h-3.5" />
            </MiniAction>
          )}
        </div>
      </div>

      {lightboxImage && (
        <ImageLightbox
          src={lightboxImage.src}
          name={lightboxImage.name}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </>
  );
}

function getReplyPreview(message: Message | null) {
  if (!message) return "Исходное сообщение не найдено";
  if (message.is_deleted) return "Сообщение удалено";
  if (message.content?.trim()) return message.content.trim();

  const firstAttachment = message.attachments[0];
  if (!firstAttachment) return "Сообщение без текста";

  if (firstAttachment.content_type?.startsWith("image/")) return "Фотография";
  if (firstAttachment.content_type?.startsWith("video/")) return "Видео";
  if (firstAttachment.content_type?.startsWith("audio/")) return "Аудио";

  return firstAttachment.filename || "Файл";
}

function renderMessageContent(content: string) {
  return tokenizeMentions(content).map((token, index) => {
    if (token.type === "mention") {
      return (
        <span key={`${token.value}-${index}`} className="message-mention">
          {token.value}
        </span>
      );
    }

    return splitTextWithLinks(token.value).map((part, partIndex) => (
      part.type === "link" ? (
        <a
          key={`${index}-${partIndex}-${part.value}`}
          href={part.href}
          target="_blank"
          rel="noreferrer noopener"
          className="message-link"
        >
          {part.value}
        </a>
      ) : (
        <span key={`${index}-${partIndex}-${part.value}`}>{part.value}</span>
      )
    ));
  });
}

function MiniAction({
  children,
  onClick,
  title,
  danger,
  buttonRef,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
  buttonRef?: React.RefObject<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      onClick={onClick}
      title={title}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-[4px] bg-transparent transition-colors",
        danger ? "text-[#F23F42] hover:bg-[#F23F42] hover:text-white" : "text-[#B5BAC1] hover:bg-white/10 hover:text-[#DBDEE1]"
      )}
    >
      {children}
    </button>
  );
}

function Attachment({
  attachment,
  onOpenImage,
}: {
  attachment: MessageAttachment;
  onOpenImage: (src: string, name: string) => void;
}) {
  const isImage = attachment.content_type?.startsWith("image/");
  const isVideo = attachment.content_type?.startsWith("video/");
  const isAudio = attachment.content_type?.startsWith("audio/");
  const extension = attachment.filename.includes(".")
    ? attachment.filename.split(".").pop()?.toUpperCase()
    : null;

  if (isImage) {
    return (
      <button
        type="button"
        onClick={() => onOpenImage(attachment.url, attachment.filename)}
        className="group/image relative mt-2 block overflow-hidden rounded-2xl border border-white/10"
      >
        <img
          src={attachment.url}
          alt={attachment.filename}
          className="block max-h-[300px] max-w-[340px] object-cover transition-transform duration-200 group-hover/image:scale-[1.01]"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover/image:bg-black/18">
          <span className="rounded-full border border-white/16 bg-black/40 p-2 text-white opacity-0 transition-opacity duration-200 group-hover/image:opacity-100">
            <Expand className="h-4 w-4" />
          </span>
        </div>
      </button>
    );
  }

  if (isVideo) {
    return (
      <video controls className="mt-2 max-h-[280px] max-w-[340px] rounded-2xl border border-white/10">
        <source src={attachment.url} type={attachment.content_type || undefined} />
      </video>
    );
  }

  if (isAudio) {
    return <audio controls className="mt-2 w-[280px] max-w-full" src={attachment.url} />;
  }

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      download={attachment.filename}
      className="mt-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-left transition-all hover:bg-white/10"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white/80">
        <FileText className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white/90">Скачать файл</p>
        <p className="text-xs text-white/45">
          {[extension, formatFileSize(attachment.size_bytes ?? 0)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/6 text-white/72">
        <Download className="w-4 h-4" />
      </div>
    </a>
  );
}

function ImageLightbox({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[rgba(5,7,14,0.86)] px-4 backdrop-blur-xl"
      onClick={onClose}
    >
      <div className="relative w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
            title="Открыть отдельно"
          >
            <Expand className="h-4 w-4" />
          </a>
          <a
            href={src}
            download={name}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] px-4 text-sm font-medium text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
            title="Скачать"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Скачать</span>
          </a>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
            title="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(31,34,49,0.92),rgba(17,18,27,0.96))] shadow-[0_30px_80px_rgba(0,0,0,0.42)]">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white/92">Изображение</p>
              <p className="truncate text-xs text-white/45">{name}</p>
            </div>
          </div>
          <div className="flex max-h-[82vh] items-center justify-center p-3 sm:p-5">
            <img
              src={src}
              alt={name}
              className="max-h-[76vh] w-auto max-w-full rounded-[22px] object-contain"
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function PollViewer({ poll, onVote }: { poll: Poll; onVote: (optionId: string) => void }) {
  const maxVotes = Math.max(...poll.options.map((o) => o.votes_count));

  return (
    <div className="mt-2 flex w-full min-w-[280px] max-w-md flex-col overflow-hidden rounded-2xl border border-white/10 bg-[rgba(255,255,255,0.03)] pb-3 pt-4">
      <div className="mb-4 flex items-start gap-3 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#69ddff,#8b7bff)] shadow-[0_4px_12px_rgba(105,221,255,0.3)]">
          <BarChart2 className="h-4 w-4 text-[#1a1c23]" />
        </div>
        <p className="mt-1 text-[14px] font-medium leading-tight text-white/90">{poll.question}</p>
      </div>

      <div className="flex flex-col gap-2 px-3">
        {poll.options.map((option) => {
          const percentage = poll.total_votes > 0 ? Math.round((option.votes_count / poll.total_votes) * 100) : 0;
          const isWinner = option.votes_count > 0 && option.votes_count === maxVotes;
          
          return (
            <button
              key={option.id}
              onClick={() => onVote(option.id)}
              className={cn(
                "group relative flex w-full cursor-pointer flex-col justify-center overflow-hidden rounded-xl border p-3 text-left transition-all",
                option.user_voted
                  ? "border-[#69ddff]/40 bg-[#69ddff]/5"
                  : "border-white/5 bg-white/5 hover:border-white/15 hover:bg-white/10"
              )}
            >
              <div
                className={cn(
                  "absolute bottom-0 left-0 top-0 transition-all duration-500",
                  option.user_voted ? "bg-[#69ddff]/15" : "bg-white/5"
                )}
                style={{ width: `${percentage}%` }}
              />
              <div className="relative z-10 flex w-full items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {option.user_voted ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#56e4ff]" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-white/30 stroke-[1.5]" />
                  )}
                  <span className={cn(
                    "truncate text-[13px] font-medium transition-colors",
                    option.user_voted ? "text-white" : "text-white/80"
                  )}>
                    {option.text}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {option.users_voted && option.users_voted.length > 0 && (
                    <div className="flex -space-x-1.5 mr-1">
                      {option.users_voted.slice(0, 3).map((u, i) => (
                        <div
                          key={u.id}
                          className="relative h-5 w-5 rounded-full border border-[rgba(255,255,255,0.1)] bg-[#2a2d3b] overflow-hidden group/avatar z-[1] hover:z-10"
                          style={{ zIndex: 10 - i }}
                          title={u.nickname}
                        >
                          {u.avatar_url ? (
                            <img src={u.avatar_url} alt={u.nickname} className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-white/70">
                              {u.nickname.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                      ))}
                      {option.users_voted.length > 3 && (
                        <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] bg-[#1a1c23] z-0 text-[9px] font-bold text-white/70">
                          +{option.users_voted.length - 3}
                        </div>
                      )}
                    </div>
                  )}
                  <span className="text-xs font-medium text-white/50">{option.votes_count}</span>
                  <span className={cn(
                    "w-8 text-right text-xs font-bold",
                    isWinner ? "text-white/90" : "text-white/50"
                  )}>
                    {percentage}%
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-3 px-4 text-xs font-medium text-white/40">
        Всего голосов: {poll.total_votes}
      </div>
    </div>
  );
}
