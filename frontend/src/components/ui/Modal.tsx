import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeW = { sm: "max-w-[400px]", md: "max-w-[520px]", lg: "max-w-[680px]" };

export function Modal({ open, onClose, title, children, size = "md", className }: ModalProps) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;

  /* Render outside the React tree into document.body so that
     backdrop-filter on parent panels does NOT break position:fixed */
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center px-4"
      style={{
        background: "radial-gradient(circle at top, rgba(86,228,255,0.08), transparent 28%), rgba(8, 9, 14, 0.78)",
        backdropFilter: "blur(18px) saturate(145%)",
        WebkitBackdropFilter: "blur(18px) saturate(145%)",
        animation: "fadeIn 0.18s ease",
      }}
    >
      {/* Backdrop click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Panel */}
      <div
        className={cn("relative w-full animate-scale-in", sizeW[size], className)}
        style={{
          background: "linear-gradient(180deg, rgba(43,44,53,0.94), rgba(28,29,36,0.97))",
          backdropFilter: "blur(34px) saturate(160%)",
          WebkitBackdropFilter: "blur(34px) saturate(160%)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 28,
          boxShadow: [
            "0 40px 90px rgba(0,0,0,0.58)",
            "0 0 0 1px rgba(255,255,255,0.02)",
            "0 0 34px rgba(86,228,255,0.08)",
            "inset 0 1px 0 rgba(255,255,255,0.06)",
          ].join(", "),
          overflow: "hidden",
        }}
      >
        <div style={{
          position: "absolute", top: 0, left: 20, right: 20, height: 1,
          background: "linear-gradient(90deg, transparent 0%, rgba(86,228,255,0.65) 40%, rgba(145,155,255,0.55) 75%, transparent 100%)",
          zIndex: 1,
        }} />

        {/* Header */}
        {title && (
          <div
            className="flex items-center justify-between px-6 py-4"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
          >
            <h2
              className="font-semibold text-[15px]"
              style={{ color: "var(--t1)", fontFamily: "var(--font-display)", letterSpacing: "-0.01em" }}
            >
              {title}
            </h2>
            <button
              onClick={onClose}
              className="flex items-center justify-center rounded-xl transition-all"
              style={{ width: 32, height: 32, color: "var(--t3)", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.04)" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                e.currentTarget.style.color = "var(--t1)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                e.currentTarget.style.color = "var(--t3)";
              }}
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="px-6 py-5 overflow-y-auto" style={{ maxHeight: "calc(100vh - 120px)" }}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
