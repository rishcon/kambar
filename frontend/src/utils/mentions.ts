export interface MentionCandidate {
  id: string;
  username: string;
  nickname: string;
  avatarUrl: string | null;
}

export interface ActiveMention {
  start: number;
  end: number;
  query: string;
}

export type MentionToken =
  | { type: "text"; value: string }
  | { type: "mention"; value: string; username: string };

const MENTION_CHAR = /[A-Za-z0-9._-]/;

function isMentionChar(char: string | undefined) {
  return !!char && MENTION_CHAR.test(char);
}

function isMentionBoundary(char: string | undefined) {
  return !char || !MENTION_CHAR.test(char);
}

export function getActiveMention(text: string, caretIndex: number): ActiveMention | null {
  const safeCaret = Math.max(0, Math.min(caretIndex, text.length));
  const beforeCaret = text.slice(0, safeCaret);
  const match = beforeCaret.match(/(^|[^A-Za-z0-9._-])@([A-Za-z0-9._-]{0,32})$/);
  if (!match) return null;

  const query = match[2] ?? "";
  const start = safeCaret - query.length - 1;
  return { start, end: safeCaret, query };
}

export function applyMention(text: string, mention: ActiveMention, username: string) {
  const nextValue = `${text.slice(0, mention.start)}@${username} ${text.slice(mention.end)}`;
  const nextCaret = mention.start + username.length + 2;
  return { value: nextValue, caret: nextCaret };
}

export function tokenizeMentions(text: string): MentionToken[] {
  const tokens: MentionToken[] = [];
  let buffer = "";
  let index = 0;

  while (index < text.length) {
    const current = text[index];
    if (current === "@" && isMentionBoundary(text[index - 1])) {
      let end = index + 1;
      while (end < text.length && isMentionChar(text[end])) end += 1;
      if (end > index + 1) {
        if (buffer) {
          tokens.push({ type: "text", value: buffer });
          buffer = "";
        }
        const value = text.slice(index, end);
        tokens.push({ type: "mention", value, username: value.slice(1) });
        index = end;
        continue;
      }
    }

    buffer += current;
    index += 1;
  }

  if (buffer) tokens.push({ type: "text", value: buffer });
  return tokens;
}
