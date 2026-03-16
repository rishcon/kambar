import type { Message, MessageAttachment } from "@/types/models";

export type MediaBucket = "all" | "media" | "photo" | "video" | "file";

export interface SharedAttachmentItem {
  id: string;
  roomId: string;
  roomName: string;
  messageId: string;
  authorName: string;
  createdAt: string;
  attachment: MessageAttachment;
  kind: "photo" | "video" | "audio" | "file";
}

export function classifyAttachment(attachment: MessageAttachment): SharedAttachmentItem["kind"] {
  if (attachment.content_type?.startsWith("image/")) return "photo";
  if (attachment.content_type?.startsWith("video/")) return "video";
  if (attachment.content_type?.startsWith("audio/")) return "audio";
  return "file";
}

export function bucketMatches(kind: SharedAttachmentItem["kind"], bucket: MediaBucket) {
  if (bucket === "all") return true;
  if (bucket === "media") return kind === "photo" || kind === "video";
  if (bucket === "photo") return kind === "photo";
  if (bucket === "video") return kind === "video";
  return kind === "file" || kind === "audio";
}

export function collectAttachmentsFromMessages(messages: Message[], roomId: string, roomName: string) {
  const items: SharedAttachmentItem[] = [];

  for (const message of messages) {
    for (const attachment of message.attachments) {
      items.push({
        id: `${message.id}:${attachment.id}`,
        roomId,
        roomName,
        messageId: message.id,
        authorName: message.author.nickname,
        createdAt: message.created_at,
        attachment,
        kind: classifyAttachment(attachment),
      });
    }
  }

  return items;
}
