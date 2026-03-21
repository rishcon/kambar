import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  MoreVertical,
  PlayCircle,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { messagesApi } from "@/api/messages";
import { Modal } from "@/components/ui/Modal";
import { formatFileSize } from "@/utils/format";
import {
  bucketMatches,
  collectAttachmentsFromMessages,
  type MediaBucket,
  type SharedAttachmentItem,
} from "@/utils/mediaLibrary";

interface RoomTarget {
  id: string;
  name: string;
}

interface SharedMediaModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  roomTargets: RoomTarget[];
  initialTab?: MediaBucket;
  compactMode?: boolean;
  onBack?: () => void;
}

const TABS: Array<{ id: MediaBucket; label: string }> = [
  { id: "all", label: "Все" },
  { id: "media", label: "Медиа" },
  { id: "photo", label: "Фото" },
  { id: "video", label: "Видео" },
  { id: "file", label: "Файлы" },
];

export function SharedMediaModal({
  open,
  onClose,
  title,
  roomTargets,
  initialTab = "all",
  compactMode = false,
  onBack,
}: SharedMediaModalProps) {
  const [activeTab, setActiveTab] = useState<MediaBucket>(initialTab);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<SharedAttachmentItem[]>([]);
  const [viewerItem, setViewerItem] = useState<SharedAttachmentItem | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const allItems: SharedAttachmentItem[] = [];

        await Promise.all(
          roomTargets.map(async (room) => {
            let before: string | undefined;
            let page = 0;

            while (page < 3) {
              const data = await messagesApi.getMessages(room.id, 50, before);
              const messages = Array.isArray(data) ? data : data.messages ?? [];
              if (messages.length === 0) break;
              allItems.push(...collectAttachmentsFromMessages(messages, room.id, room.name));
              if (messages.length < 50) break;
              before = messages[0]?.id;
              page += 1;
            }
          }),
        );

        if (cancelled) return;

        setItems(
          allItems
            .filter((item, index, list) => list.findIndex((entry) => entry.id === item.id) === index)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        );
      } catch {
        if (!cancelled) toast.error("Не удалось загрузить медиа и файлы");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [open, roomTargets]);

  useEffect(() => {
    if (!open) {
      setActiveTab(initialTab);
      setViewerItem(null);
    }
  }, [initialTab, open]);

  useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [initialTab, open]);

  const visibleItems = useMemo(
    () => items.filter((item) => bucketMatches(item.kind, activeTab)),
    [activeTab, items],
  );

  const tabCounts = useMemo(
    () => ({
      all: items.length,
      media: items.filter((item) => bucketMatches(item.kind, "media")).length,
      photo: items.filter((item) => bucketMatches(item.kind, "photo")).length,
      video: items.filter((item) => bucketMatches(item.kind, "video")).length,
      file: items.filter((item) => bucketMatches(item.kind, "file")).length,
    }),
    [items],
  );

  const isGridTab = activeTab === "media" || activeTab === "photo" || activeTab === "video";
  const groupedItems = useMemo(() => {
    const groups = new Map<string, SharedAttachmentItem[]>();
    for (const item of visibleItems) {
      const key = format(new Date(item.createdAt), "LLLL", { locale: undefined });
      groups.set(key, [...(groups.get(key) || []), item]);
    }
    return Array.from(groups.entries());
  }, [visibleItems]);

  if (compactMode) {
    return (
      <>
        {open && (
          <div className="fixed inset-0 z-[9999] bg-[rgba(6,10,18,0.62)]" onClick={onClose}>
            <div
              className="absolute left-1/2 top-8 h-[calc(100vh-64px)] w-[390px] -translate-x-1/2 overflow-hidden rounded-[18px] border border-white/10 bg-[#1a2430] shadow-[0_28px_80px_rgba(0,0,0,0.5)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex h-[56px] items-center gap-3 border-b border-white/6 px-4">
                <button
                  type="button"
                  onClick={onBack ?? onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/72 transition-colors hover:bg-white/6 hover:text-white"
                  title="Назад"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <p className="flex-1 truncate text-[15px] font-semibold text-white">
                  {activeTab === "photo" ? "Фотографии" : activeTab === "video" ? "Видео" : activeTab === "file" ? "Файлы" : "Медиа"}
                </p>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/6 hover:text-white"
                  title="Ещё"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/72 transition-colors hover:bg-white/6 hover:text-white"
                  title="Закрыть"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="h-[calc(100%-56px)] overflow-y-auto px-2 pb-4 pt-3">
                {loading ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white/55" />
                  </div>
                ) : visibleItems.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <FolderOpen className="mb-3 h-8 w-8 text-white/30" />
                    <p className="text-sm font-semibold text-white/84">Пока ничего нет</p>
                  </div>
                ) : isGridTab ? (
                  <div className="space-y-3">
                    {groupedItems.map(([monthLabel, monthItems]) => (
                      <section key={monthLabel}>
                        <h3 className="px-1 pb-2 text-sm font-semibold capitalize text-white">{monthLabel}</h3>
                        <div className="grid grid-cols-4 gap-[2px] overflow-hidden rounded-[10px] bg-black/20">
                          {monthItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setViewerItem(item)}
                              className="group relative aspect-square overflow-hidden bg-[#263241]"
                            >
                              {item.kind === "photo" ? (
                                <img src={item.attachment.url} alt={item.attachment.filename} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                              ) : (
                                <video src={item.attachment.url} className="h-full w-full object-cover" />
                              )}
                              {item.kind === "video" && (
                                <>
                                  <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,0.28))]" />
                                  <span className="absolute bottom-1 left-1 rounded bg-[rgba(0,0,0,0.55)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    {formatVideoDuration(item)}
                                  </span>
                                </>
                              )}
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {groupedItems.map(([monthLabel, monthItems]) => (
                      <section key={monthLabel}>
                        <h3 className="px-1 pb-2 text-sm font-semibold capitalize text-white">{monthLabel}</h3>
                        <div className="space-y-1.5">
                          {monthItems.map((item) => {
                            const isMedia = item.kind === "photo" || item.kind === "video";
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => isMedia ? setViewerItem(item) : window.open(item.attachment.url, "_blank")}
                                className="flex w-full items-center gap-3 rounded-[12px] bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                              >
                                <div className="flex shrink-0 h-10 w-10 overflow-hidden items-center justify-center rounded-[12px] bg-white/[0.06] text-white/76">
                                  {isMedia ? (
                                    item.kind === "photo" ? (
                                      <img src={item.attachment.url} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                      <video src={item.attachment.url} className="h-full w-full object-cover" />
                                    )
                                  ) : (
                                    <FileText className="h-4 w-4" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-white/92">{item.attachment.filename}</p>
                                  <p className="truncate text-xs text-white/42">{format(new Date(item.createdAt), "dd.MM.yyyy HH:mm")}</p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {viewerItem && <MediaViewer item={viewerItem} onClose={() => setViewerItem(null)} />}
      </>
    );
  }

  return (
    <>
      <Modal open={open} onClose={onClose} title={title} size="lg" className="max-w-[980px]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="rounded-2xl border px-4 py-2 text-sm font-semibold transition-all"
                style={{
                  background: activeTab === tab.id ? "rgba(129,140,248,0.16)" : "rgba(255,255,255,0.04)",
                  borderColor: activeTab === tab.id ? "rgba(129,140,248,0.34)" : "rgba(255,255,255,0.08)",
                  color: activeTab === tab.id ? "var(--purple-light)" : "var(--t2)",
                }}
              >
                {tab.label} · {tabCounts[tab.id]}
              </button>
            ))}
          </div>

          <div
            className="rounded-[24px] border p-4"
            style={{
              background: "linear-gradient(180deg, rgba(31,33,44,0.82), rgba(22,24,34,0.92))",
              borderColor: "rgba(255,255,255,0.08)",
            }}
          >
            {loading ? (
              <div className="flex min-h-[340px] items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--purple-light)" }} />
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
                <div
                  className="mb-4 flex h-16 w-16 items-center justify-center rounded-[20px]"
                  style={{ background: "rgba(129,140,248,0.08)", color: "rgba(129,140,248,0.72)" }}
                >
                  <FolderOpen className="h-7 w-7" />
                </div>
                <p className="text-sm font-semibold text-white/86">Пока ничего нет</p>
                <p className="mt-1 text-xs text-white/42">Здесь появятся фото, видео и файлы из этого чата.</p>
              </div>
            ) : isGridTab ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {visibleItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setViewerItem(item)}
                    className="group relative overflow-hidden rounded-[20px] border text-left transition-transform hover:-translate-y-0.5"
                    style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
                  >
                    <div className="relative aspect-square overflow-hidden bg-black/20">
                      {item.kind === "photo" ? (
                        <img src={item.attachment.url} alt={item.attachment.filename} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      ) : (
                        <video src={item.attachment.url} className="h-full w-full object-cover" />
                      )}
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent,rgba(6,9,16,0.72))]" />
                      {item.kind === "video" && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[rgba(8,10,16,0.52)] backdrop-blur-md">
                            <PlayCircle className="h-8 w-8 text-white/92" />
                          </div>
                        </div>
                      )}
                      <div className="absolute bottom-2 left-2 right-2">
                        <p className="truncate text-xs font-semibold text-white/92">{item.attachment.filename}</p>
                        <p className="mt-1 text-[11px] text-white/58">
                          {item.roomName} · {format(new Date(item.createdAt), "dd.MM.yyyy")}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {visibleItems.map((item) => {
                  const isMedia = item.kind === "photo" || item.kind === "video";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => isMedia ? setViewerItem(item) : window.open(item.attachment.url, "_blank")}
                      className="flex w-full items-center gap-3 rounded-[18px] border px-3 py-3 text-left transition-colors hover:bg-white/5"
                      style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
                    >
                      <div className="flex shrink-0 h-12 w-12 overflow-hidden items-center justify-center rounded-[16px] bg-[rgba(129,140,248,0.14)] text-[var(--purple-light)]">
                        {isMedia ? (
                          item.kind === "photo" ? (
                            <img src={item.attachment.url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <video src={item.attachment.url} className="h-full w-full object-cover" />
                          )
                        ) : (
                          <FileText className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white/92">{item.attachment.filename}</p>
                        <p className="mt-1 text-xs text-white/46">
                          {item.roomName} · {item.authorName} · {format(new Date(item.createdAt), "dd.MM.yyyy HH:mm")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-white/72">
                          {item.attachment.size_bytes ? formatFileSize(item.attachment.size_bytes) : "Файл"}
                        </p>
                        <p className="mt-1 text-[11px] text-white/38">{item.kind === "audio" ? "Аудио" : isMedia ? "Медиа" : "Файл"}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {viewerItem && <MediaViewer item={viewerItem} onClose={() => setViewerItem(null)} />}
    </>
  );
}

function formatVideoDuration(item: SharedAttachmentItem) {
  const match = item.attachment.filename.match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
  if (!match) return "Видео";
  if (match[3]) return `${match[1]}:${match[2]}:${match[3]}`;
  return `${match[1]}:${match[2]}`;
}

function MediaViewer({ item, onClose }: { item: SharedAttachmentItem; onClose: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[rgba(4,6,12,0.86)] px-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="relative w-full max-w-6xl" onClick={(event) => event.stopPropagation()}>
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          <a
            href={item.attachment.url}
            download={item.attachment.filename}
            className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] px-4 text-sm font-medium text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
          >
            <Download className="h-4 w-4" />
            Скачать
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-[rgba(31,34,49,0.9)] text-white/88 backdrop-blur-md transition-colors hover:bg-[rgba(45,49,66,0.96)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-hidden rounded-[32px] border border-white/10 bg-[rgba(8,10,17,0.9)] shadow-[0_40px_90px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white/92">{item.attachment.filename}</p>
              <p className="truncate text-xs text-white/42">
                {item.roomName} · {item.authorName} · {format(new Date(item.createdAt), "dd.MM.yyyy HH:mm")}
              </p>
            </div>
          </div>
          <div className="flex max-h-[84vh] items-center justify-center p-4">
            {item.kind === "video" ? (
              <video src={item.attachment.url} controls autoPlay className="max-h-[80vh] max-w-full rounded-[18px]" />
            ) : (
              <img src={item.attachment.url} alt={item.attachment.filename} className="max-h-[80vh] max-w-full rounded-[18px] object-contain" />
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
