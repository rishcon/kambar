import { Mic, MicOff, Phone, PhoneOff, MonitorUp, MonitorOff } from "lucide-react";

function CircleButton({
  title,
  onClick,
  variant = "neutral",
  children,
}: {
  title: string;
  onClick: () => void;
  variant?: "neutral" | "success" | "danger";
  children: React.ReactNode;
}) {
  const palette = {
    neutral: {
      bg: "rgba(255,255,255,0.08)",
      border: "rgba(255,255,255,0.14)",
      color: "rgba(255,255,255,0.82)",
    },
    success: {
      bg: "rgba(16,185,129,0.22)",
      border: "rgba(16,185,129,0.34)",
      color: "#A7F3D0",
    },
    danger: {
      bg: "rgba(239,68,68,0.22)",
      border: "rgba(239,68,68,0.34)",
      color: "#FCA5A5",
    },
  }[variant];

  return (
    <button
      onClick={onClick}
      title={title}
      className="flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform duration-150 hover:scale-[1.04]"
      style={{
        background: palette.bg,
        borderColor: palette.border,
        color: palette.color,
        boxShadow: "0 12px 30px rgba(0,0,0,0.24)",
      }}
    >
      {children}
    </button>
  );
}

export function CallControls({
  muted,
  screenSharing,
  onToggleMute,
  onToggleScreenShare,
  onAccept,
  onDecline,
  onJoin,
}: {
  muted?: boolean;
  screenSharing?: boolean;
  onToggleMute?: () => void;
  onToggleScreenShare?: () => void;
  onAccept?: () => void;
  onDecline: () => void;
  onJoin?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {typeof muted === "boolean" && onToggleMute && (
        <CircleButton
          title={muted ? "Включить микрофон" : "Выключить микрофон"}
          onClick={onToggleMute}
          variant={muted ? "danger" : "neutral"}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </CircleButton>
      )}

      {typeof screenSharing === "boolean" && onToggleScreenShare && (
        <CircleButton
          title={screenSharing ? "Остановить демонстрацию" : "Демонстрация экрана"}
          onClick={onToggleScreenShare}
          variant={screenSharing ? "danger" : "neutral"}
        >
          {screenSharing ? <MonitorOff className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />}
        </CircleButton>
      )}

      {onAccept && (
        <CircleButton title="Ответить" onClick={onAccept} variant="success">
          <Phone className="h-5 w-5" />
        </CircleButton>
      )}

      {onJoin && (
        <CircleButton title="Присоединиться" onClick={onJoin} variant="success">
          <Phone className="h-5 w-5" />
        </CircleButton>
      )}

      <CircleButton title="Завершить" onClick={onDecline} variant="danger">
        <PhoneOff className="h-5 w-5" />
      </CircleButton>
    </div>
  );
}
