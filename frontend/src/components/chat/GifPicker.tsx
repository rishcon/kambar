import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Search, X, Loader2 } from "lucide-react";

const GIPHY_KEY = "NCe1pJ14ib7ZPXvLS6puFgiVnDu5xV4i";

interface GiphyGif {
  id: string;
  images: {
    fixed_width_small: { url: string; width: string; height: string };
    original: { url: string };
  };
  title: string;
}

interface GifPickerProps {
  onSelect: (url: string) => void;
  onClose: () => void;
  variant?: "compact" | "expanded";
  anchorRef?: RefObject<HTMLElement | null>;
}

export function GifPicker({ onSelect, onClose, variant = "compact", anchorRef }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<GiphyGif[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isExpanded = variant === "expanded";

  const fetchGifs = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const endpoint = q.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=g&lang=ru`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=24&rating=g`;
      const res = await fetch(endpoint);
      const json = await res.json();
      setGifs(Array.isArray(json.data) ? json.data : []);
    } catch {
      setGifs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load trending on mount
  useEffect(() => {
    fetchGifs("");
  }, [fetchGifs]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchGifs(query), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, fetchGifs]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const position = useMemo(() => {
    if (typeof window === "undefined") return {};

    if (isExpanded) {
      const width = Math.min(820, window.innerWidth - 132);
      const height = Math.min(520, Math.floor(window.innerHeight * 0.62));
      const leftBase = window.innerWidth / 2 - width / 2;
      return {
        position: "fixed" as const,
        left: Math.max(88, leftBase),
        right: "auto" as const,
        bottom: 20,
        width,
        height,
        maxHeight: height,
        zIndex: 9999,
      };
    }

    const rect = anchorRef?.current?.getBoundingClientRect();
    if (!rect) {
      const width = Math.min(420, window.innerWidth - 24);
      const height = Math.min(430, window.innerHeight - 24);
      return {
        position: "fixed" as const,
        right: 12,
        bottom: 84,
        width,
        height,
        maxHeight: height,
        zIndex: 9999,
      };
    }

    const width = Math.min(420, window.innerWidth - 24);
    const height = Math.min(430, window.innerHeight - 24);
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
      maxHeight: height,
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
      {/* Header */}
      <div style={{ padding: isExpanded ? "16px 16px 10px" : "12px 12px 8px", flexShrink: 0 }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.09)",
          borderRadius: isExpanded ? 14 : 12,
          padding: isExpanded ? "10px 12px" : "7px 10px",
        }}>
          <Search style={{ width: 15, height: 15, color: "rgba(255,255,255,0.35)", flexShrink: 0 }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск гифок..."
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "var(--t1)",
              fontSize: isExpanded ? 14 : 13,
              fontFamily: "var(--font-sans)",
            }}
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.35)", display: "flex" }}
            >
              <X style={{ width: 14, height: 14 }} />
            </button>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, paddingLeft: 4 }}>
          <span style={{ fontSize: 11, color: "rgba(255,255,255,0.25)", fontWeight: 600, letterSpacing: "0.06em" }}>
            {query.trim() ? "РЕЗУЛЬТАТЫ" : "В ТРЕНДЕ"}
          </span>
          <img
            src="https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/GIPHY-Logo.svg/220px-GIPHY-Logo.svg.png"
            alt="Powered by GIPHY"
            style={{ height: 16, opacity: 0.45, filter: "grayscale(1)" }}
          />
        </div>
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflowY: "auto", padding: isExpanded ? "0 14px 14px" : "0 10px 10px" }}>
        {loading && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: 120 }}>
            <Loader2 style={{ width: 22, height: 22, color: "rgba(129,140,248,0.7)", animation: "spin 0.8s linear infinite" }} />
          </div>
        )}

        {!loading && gifs.length === 0 && (
          <div style={{ textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: 13, padding: "24px 0" }}>
            Ничего не найдено
          </div>
        )}

        {!loading && gifs.length > 0 && (
          <div style={{
            display: "grid",
            gridTemplateColumns: isExpanded ? "repeat(auto-fill, minmax(140px, 1fr))" : "repeat(3, 1fr)",
            gap: isExpanded ? 8 : 6,
          }}>
            {gifs.map((gif) => (
              <button
                key={gif.id}
                onClick={() => {
                  onSelect(gif.images.original.url);
                  onClose();
                }}
                title={gif.title}
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 10,
                  overflow: "hidden",
                  cursor: "pointer",
                  padding: 0,
                  aspectRatio: "1 / 1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "transform 0.12s, border-color 0.12s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.04)";
                  e.currentTarget.style.borderColor = "rgba(129,140,248,0.45)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                }}
              >
                <img
                  src={gif.images.fixed_width_small.url}
                  alt={gif.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(picker, document.body) : picker;
}
