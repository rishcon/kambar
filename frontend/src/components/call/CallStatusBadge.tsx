export function CallStatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "success" | "danger";
}) {
  const palette = {
    neutral: {
      bg: "rgba(90,156,255,0.16)",
      border: "rgba(90,156,255,0.28)",
      color: "rgba(225,238,255,0.92)",
    },
    success: {
      bg: "rgba(16,185,129,0.16)",
      border: "rgba(16,185,129,0.3)",
      color: "#A7F3D0",
    },
    danger: {
      bg: "rgba(239,68,68,0.16)",
      border: "rgba(239,68,68,0.3)",
      color: "#FECACA",
    },
  }[tone];

  return (
    <span
      className="inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]"
      style={{
        background: palette.bg,
        borderColor: palette.border,
        color: palette.color,
      }}
    >
      {label}
    </span>
  );
}
