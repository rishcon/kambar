import { Phone, PhoneIncoming, Radio, X } from "lucide-react";

export function CallInlineBanner({
  title,
  subtitle,
  tone = "neutral",
  onPrimary,
  primaryLabel,
  onDismiss,
}: {
  title: string;
  subtitle: string;
  tone?: "neutral" | "success";
  onPrimary: () => void;
  primaryLabel: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3"
      style={{
        background: tone === "success" ? "rgba(16,185,129,0.12)" : "rgba(90,156,255,0.1)",
        borderColor: tone === "success" ? "rgba(16,185,129,0.22)" : "rgba(90,156,255,0.18)",
      }}
    >
      <div
        className="flex h-10 w-10 items-center justify-center rounded-2xl"
        style={{
          background: "linear-gradient(135deg, rgba(90,156,255,0.3), rgba(16,185,129,0.2))",
          color: "rgba(255,255,255,0.88)",
        }}
      >
        {tone === "success" ? <Radio className="h-4 w-4" /> : <PhoneIncoming className="h-4 w-4" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold" style={{ color: "var(--t1)" }}>{title}</div>
        <div className="truncate text-xs" style={{ color: "var(--t3)" }}>{subtitle}</div>
      </div>

      <button
        onClick={onPrimary}
        className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
        style={{
          background: "rgba(16,185,129,0.18)",
          borderColor: "rgba(16,185,129,0.24)",
          color: "#A7F3D0",
        }}
      >
        <Phone className="h-3.5 w-3.5" />
        {primaryLabel}
      </button>

      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex h-9 w-9 items-center justify-center rounded-xl border"
          style={{
            background: "rgba(255,255,255,0.05)",
            borderColor: "rgba(255,255,255,0.1)",
            color: "rgba(255,255,255,0.65)",
          }}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
