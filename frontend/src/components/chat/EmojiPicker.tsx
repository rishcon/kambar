import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";

const CATEGORIES: { label: string; icon: string; emojis: string[] }[] = [
  {
    label: "Часто",
    icon: "🕐",
    emojis: ["😀","😂","🥹","😍","🥰","😎","🤔","😅","😭","😤","🔥","❤️","👍","👎","🎉","💯","🙏","😊","😢","😡"],
  },
  {
    label: "Смайлы",
    icon: "😀",
    emojis: [
      "😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙",
      "🥲","😋","😛","😜","🤪","😝","🤑","🤗","🤭","🫣","🤫","🤔","🫠","🤐","🤨","😐","😑","😶","🫥",
      "😏","😒","🙄","😬","🤥","🫨","😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🤧","🥵","🥶",
      "🥴","😵","🤯","🤠","🥸","😎","🤓","🧐","😕","🫤","😟","🙁","😮","😯","😲","😳","🥺","🥹","😦",
      "😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓","😩","😫","🥱","😤","😡","😠","🤬","😈",
      "👿","💀","☠️","💩","🤡","👹","👺","👻","👽","👾","🤖",
    ],
  },
  {
    label: "Жесты",
    icon: "👋",
    emojis: [
      "👋","🤚","🖐️","✋","🖖","🫱","🫲","🫳","🫴","👌","🤌","🤏","✌️","🤞","🫰","🤟","🤘","🤙","👈","👉",
      "👆","🖕","👇","☝️","🫵","👍","👎","✊","👊","🤛","🤜","👏","🙌","🫶","👐","🤲","🤝","🙏","✍️",
      "💅","🤳","💪","🦾","🦿","🦵","🦶","👂","🦻","👃","🫀","🫁","🧠","🦷","🦴","👀","👁️","👅","👄",
    ],
  },
  {
    label: "Животные",
    icon: "🐶",
    emojis: [
      "🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐻‍❄️","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🙈","🙉","🙊","🐒",
      "🐔","🐧","🐦","🐤","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🪱","🐛","🦋","🐌","🐞","🐜",
      "🪰","🪲","🪳","🦟","🦗","🕷️","🦂","🐢","🐍","🦎","🦖","🦕","🐙","🦑","🦐","🦞","🦀","🐡","🐠",
      "🐟","🐬","🐳","🐋","🦈","🐊","🐅","🐆","🦓","🦍","🦧","🦣","🐘","🦛","🦏","🐪","🐫","🦒","🦘",
      "🦬","🐃","🐂","🐄","🐎","🐖","🐏","🐑","🦙","🐐","🦌","🐕","🐩","🦮","🐕‍🦺","🐈","🐈‍⬛","🪶","🐓",
      "🦃","🦤","🦚","🦜","🦢","🦩","🕊️","🐇","🦝","🦨","🦡","🦫","🦦","🦥","🐁","🐀","🐿️","🦔",
    ],
  },
  {
    label: "Еда",
    icon: "🍕",
    emojis: [
      "🍏","🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🍆","🥑",
      "🫒","🥦","🥬","🥒","🌶️","🫑","🧄","🧅","🥔","🍠","🫘","🥐","🥯","🍞","🥖","🥨","🧀","🥚","🧆","🥞",
      "🧇","🥓","🥩","🍗","🍖","🌭","🍔","🍟","🍕","🫓","🥪","🥙","🧆","🌮","🌯","🫔","🥗","🥘","🫕","🥫",
      "🍱","🍘","🍙","🍚","🍛","🍜","🍝","🍠","🍢","🍣","🍤","🍥","🥮","🍡","🧁","🎂","🍰","🍦","🍧","🍨",
      "🍩","🍪","🍫","🍬","🍭","🍮","🍯","🍼","🥛","☕","🫖","🍵","🧃","🥤","🧋","🍶","🍺","🍻","🥂","🍷",
      "🫗","🥃","🍸","🍹","🧉","🍾","🧊","🥄","🍴","🍽️","🥢","🧂",
    ],
  },
  {
    label: "Активность",
    icon: "⚽",
    emojis: [
      "⚽","🏀","🏈","⚾","🥎","🎾","🏐","🏉","🥏","🎱","🪀","🏓","🏸","🏒","🥅","⛳","🪁","🏹","🎣","🤿",
      "🥊","🥋","🎽","🛹","🛼","🛷","⛸️","🥌","🎿","⛷️","🏂","🪂","🏋️","🤼","🤸","⛹️","🤺","🤾","🏌️",
      "🏇","🧘","🏄","🏊","🤽","🚣","🧗","🚵","🚴","🏆","🥇","🥈","🥉","🏅","🎖️","🏵️","🎗️","🎫","🎟️",
      "🎪","🤹","🎭","🩰","🎨","🎬","🎤","🎧","🎼","🎹","🥁","🪘","🎷","🎺","🎸","🪕","🎻","🎲","♟️",
      "🎯","🎳","🎮","🎰","🧩",
    ],
  },
  {
    label: "Путешествия",
    icon: "🚗",
    emojis: [
      "🚗","🚕","🚙","🚌","🚎","🏎️","🚓","🚑","🚒","🚐","🛻","🚚","🚛","🚜","🦯","🦽","🦼","🛴","🚲","🛵",
      "🏍️","🛺","🚨","🚔","🚍","🚘","🚖","🛸","🚁","🛶","⛵","🚤","🛥️","🛳️","⛴️","🚢","✈️","🛩️","🛫","🛬",
      "🪂","💺","🚀","🛸","🚂","🚃","🚄","🚅","🚆","🚇","🚈","🚉","🚊","🚞","🚝","🚋","🛤️","🛣️","⛽","🪝",
      "🏕️","🏖️","🏜️","🏝️","🏞️","🏟️","🏛️","🏗️","🧱","🪨","🪵","🛖","🏘️","🏚️","🏠","🏡","🏢","🏣","🏤",
      "🏥","🏦","🏨","🏩","🏪","🏫","🏬","🏭","🌃","🌄","🌅","🌆","🌇","🌉","🌌","🌠",
    ],
  },
  {
    label: "Символы",
    icon: "❤️",
    emojis: [
      "❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","❤️‍🔥","❤️‍🩹","💔","💖","💗","💓","💞","💕","💟","☮️","✝️",
      "☯️","✡️","🕎","🔯","☸️","🛐","⛎","♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓","🆔",
      "⚛️","🉑","☢️","☣️","📴","📳","🈶","🈚","🈸","🈺","🈷️","✴️","🆚","💮","🉐","㊙️","㊗️","🈴","🈵","🈹",
      "🈲","🅰️","🅱️","🆎","🆑","🅾️","🆘","❌","⭕","🛑","⛔","📛","🚫","💯","💢","♨️","🚷","🚯","🚳","🚱",
      "🔞","📵","🔕","🎵","🎶","✔️","❎","🆗","🆙","🆒","🆕","🆓","⛹️","🔱","📛","🔰","♻️","✅","🈯","💹",
      "❇️","✳️","❎","🌐","💠","Ⓜ️","🌀","💤","🏧","🚾","♿","🅿️","🛗","🈳","🈂️","🛂","🛃","🛄","🛅",
      "🚹","🚺","🚼","⚧️","🚻","🚮","🎦","📶","🈁","🔣","ℹ️","🔤","🔡","🔠","🆖","🆗","🔝","🆙","🆒",
      "🔙","🔛","🔜","🔚","⏩","⏫","⏪","⏬","◀️","▶️","🔼","🔽","⏹","⏺","⏏","🎦","🔅","🔆","📶","🔀",
      "🔁","🔂","▶️","⏩","⏭","⏯","◀️","⏮","🔇","🔈","🔉","🔊","📢","📣","📯","🔔","🔕","🎼",
      "💱","💲","⁉️","🔃","➕","➖","✖️","➗","♾️","💲","💱","‼️","⁉️","❓","❔","❕","❗","〰️","🔘",
      "🔲","🔳","⬛","⬜","◼️","◻️","◾","◽","▪️","▫️","🟥","🟧","🟨","🟩","🟦","🟪","⚫","⚪","🟫",
    ],
  },
  {
    label: "Флаги",
    icon: "🚩",
    emojis: [
      "🏳️","🏴","🏁","🚩","🏴‍☠️","🏳️‍🌈","🏳️‍⚧️","🇰🇿","🇷🇺","🇺🇸","🇬🇧","🇩🇪","🇫🇷","🇯🇵","🇨🇳","🇰🇷","🇮🇳",
      "🇧🇷","🇨🇦","🇦🇺","🇮🇹","🇪🇸","🇲🇽","🇳🇱","🇵🇱","🇸🇪","🇳🇴","🇫🇮","🇩🇰","🇨🇭","🇦🇹","🇧🇪","🇵🇹",
      "🇬🇷","🇺🇦","🇹🇷","🇸🇦","🇦🇪","🇮🇱","🇮🇷","🇮🇶","🇵🇰","🇦🇫","🇧🇩","🇻🇳","🇹🇭","🇮🇩","🇲🇾","🇵🇭",
    ],
  },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  variant?: "compact" | "expanded";
  anchorRef?: RefObject<HTMLElement | null>;
}

export function EmojiPicker({ onSelect, onClose, variant = "compact", anchorRef }: EmojiPickerProps) {
  const [activeCategory, setActiveCategory] = useState(0);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const isExpanded = variant === "expanded";

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const displayEmojis = search.trim()
    ? (() => {
        const q = search.toLowerCase();
        // Categories whose label matches the query go first
        const matching = CATEGORIES.filter((c) => c.label.toLowerCase().includes(q));
        const rest = CATEGORIES.filter((c) => !c.label.toLowerCase().includes(q));
        const ordered = [...matching, ...rest];
        return ordered.flatMap((c) => c.emojis).slice(0, 80);
      })()
    : CATEGORIES[activeCategory]?.emojis ?? [];

  const position = useMemo(() => {
    if (typeof window === "undefined") return {};

    if (isExpanded) {
      const width = Math.min(760, window.innerWidth - 132);
      const height = Math.min(500, Math.floor(window.innerHeight * 0.58));
      const leftBase = window.innerWidth / 2 - width / 2;
      return {
        position: "fixed" as const,
        left: Math.max(88, leftBase),
        right: "auto" as const,
        bottom: 20,
        width,
        height,
        zIndex: 9999,
      };
    }

    const rect = anchorRef?.current?.getBoundingClientRect();
    if (!rect) {
      const width = Math.min(360, window.innerWidth - 24);
      const height = Math.min(400, window.innerHeight - 24);
      return {
        position: "fixed" as const,
        right: 12,
        bottom: 84,
        width,
        height,
        zIndex: 9999,
      };
    }

    const width = Math.min(360, window.innerWidth - 24);
    const height = Math.min(400, window.innerHeight - 24);
    const gap = 10;
    const left = Math.min(
      Math.max(12, rect.right - width),
      window.innerWidth - width - 12,
    );
    const top = rect.top - height - gap >= 12
      ? rect.top - height - gap
      : Math.max(12, rect.bottom - height);

    return {
      position: "fixed" as const,
      left,
      top,
      width,
      height,
      zIndex: 9999,
    };
  }, [anchorRef, isExpanded]);

  const picker = (
    <div
      ref={containerRef}
      style={{
        ...position,
        background: "rgba(18,18,26,0.97)",
        border: "1px solid rgba(255,255,255,0.10)",
        borderRadius: isExpanded ? 24 : 18,
        boxShadow: "0 24px 64px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)",
        backdropFilter: "blur(28px)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        transformOrigin: "bottom right",
      }}
    >
      {/* Search bar */}
      <div style={{ padding: isExpanded ? "18px 18px 10px" : "12px 12px 8px", flexShrink: 0 }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.09)",
          borderRadius: isExpanded ? 16 : 12,
          padding: isExpanded ? "12px 14px" : "7px 10px",
        }}>
          <span style={{ fontSize: 14 }}>🔍</span>
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск эмодзи..."
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "var(--t1)",
              fontSize: isExpanded ? 15 : 13,
              fontFamily: "var(--font-sans)",
            }}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.35)", fontSize: 14, display: "flex", alignItems: "center" }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category tabs */}
      {!search && (
        <div style={{
          display: "flex",
          gap: 2,
          padding: isExpanded ? "0 14px 10px" : "0 10px 8px",
          flexShrink: 0,
          overflowX: "auto",
        }}>
          {CATEGORIES.map((cat, i) => (
            <button
              key={i}
              onClick={() => setActiveCategory(i)}
              title={cat.label}
              style={{
                flexShrink: 0,
                width: isExpanded ? 34 : 32,
                height: isExpanded ? 34 : 32,
                borderRadius: isExpanded ? 12 : 8,
                border: "none",
                cursor: "pointer",
                fontSize: isExpanded ? 18 : 17,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: activeCategory === i ? "rgba(129,140,248,0.18)" : "transparent",
                transition: "background 0.12s",
                outline: activeCategory === i ? "1px solid rgba(129,140,248,0.4)" : "none",
              }}
              onMouseEnter={(e) => {
                if (activeCategory !== i) e.currentTarget.style.background = "rgba(255,255,255,0.06)";
              }}
              onMouseLeave={(e) => {
                if (activeCategory !== i) e.currentTarget.style.background = "transparent";
              }}
            >
              {cat.icon}
            </button>
          ))}
        </div>
      )}

      {/* Emoji grid */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: isExpanded ? "0 14px 14px" : "0 10px 10px",
        scrollbarWidth: "thin",
        scrollbarColor: "rgba(255,255,255,0.1) transparent",
      }}>
        {search && (
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontWeight: 600, letterSpacing: "0.06em", marginBottom: 8, paddingLeft: 2 }}>
            ВСЕ ЭМОДЗИ
          </p>
        )}
        <div style={{
          display: "grid",
          gridTemplateColumns: isExpanded ? "repeat(auto-fill, minmax(42px, 1fr))" : "repeat(8, 1fr)",
          gap: isExpanded ? 5 : 2,
        }}>
          {displayEmojis.map((emoji, i) => (
            <button
              key={i}
              onClick={() => onSelect(emoji)}
              style={{
                fontSize: isExpanded ? 22 : 22,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                borderRadius: isExpanded ? 10 : 8,
                padding: isExpanded ? "5px 2px" : "4px 2px",
                lineHeight: 1,
                transition: "background 0.1s, transform 0.1s",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                e.currentTarget.style.transform = "scale(1.2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Category label */}
      {!search && (
        <div style={{
          flexShrink: 0,
          padding: isExpanded ? "8px 14px" : "6px 14px",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          fontSize: isExpanded ? 12 : 11,
          color: "rgba(255,255,255,0.3)",
          fontWeight: 600,
          letterSpacing: "0.08em",
        }}>
          {CATEGORIES[activeCategory]?.label.toUpperCase()}
        </div>
      )}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(picker, document.body) : picker;
}
