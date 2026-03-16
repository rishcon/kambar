import { Mic, MicOff, Phone, PhoneIncoming, PhoneOff, Radio } from "lucide-react";
import { CallParticipantStack } from "@/components/call/CallParticipantStack";
import type { CallPeer } from "@/store/callStore";
import type { GCallParticipant } from "@/store/groupCallStore";

type FooterParticipant = CallPeer | GCallParticipant;

export function CallFooterStatus({
  title,
  subtitle,
  participants,
  active = false,
  muted = false,
  incoming = false,
  onReturn,
  onHangUp,
  onToggleMute,
  onAccept,
}: {
  title: string;
  subtitle: string;
  participants: FooterParticipant[];
  active?: boolean;
  muted?: boolean;
  incoming?: boolean;
  onReturn: () => void;
  onHangUp: () => void;
  onToggleMute?: () => void;
  onAccept?: () => void;
}) {
  return (
    <div
      className="mt-2 rounded-2xl border p-3"
      style={{
        background: "rgba(8,12,20,0.72)",
        borderColor: incoming ? "rgba(90,156,255,0.25)" : active ? "rgba(16,185,129,0.24)" : "rgba(255,255,255,0.08)",
        boxShadow: "0 12px 30px rgba(0,0,0,0.22)",
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-2xl"
          style={{
            background: incoming
              ? "linear-gradient(135deg, rgba(90,156,255,0.3), rgba(124,131,245,0.22))"
              : "linear-gradient(135deg, rgba(16,185,129,0.24), rgba(90,156,255,0.2))",
            color: "#E5F3FF",
          }}
        >
          {incoming ? <PhoneIncoming className="h-4 w-4" /> : active ? <Radio className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold" style={{ color: "rgba(255,255,255,0.92)" }}>{title}</div>
          <div className="truncate text-xs" style={{ color: "rgba(255,255,255,0.55)" }}>{subtitle}</div>
        </div>
      </div>

      {participants.length > 0 && (
        <div className="mt-3">
          <CallParticipantStack participants={participants} limit={4} />
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        {onToggleMute && (
          <button
            onClick={onToggleMute}
            className="flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              background: muted ? "rgba(239,68,68,0.18)" : "rgba(255,255,255,0.06)",
              borderColor: muted ? "rgba(239,68,68,0.24)" : "rgba(255,255,255,0.1)",
              color: muted ? "#FCA5A5" : "rgba(255,255,255,0.78)",
            }}
          >
            {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}

        {onAccept && (
          <button
            onClick={onAccept}
            className="flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              background: "rgba(16,185,129,0.18)",
              borderColor: "rgba(16,185,129,0.24)",
              color: "#A7F3D0",
            }}
          >
            <Phone className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={onReturn}
          className="flex-1 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{
            background: "rgba(255,255,255,0.06)",
            borderColor: "rgba(255,255,255,0.1)",
            color: "rgba(255,255,255,0.86)",
          }}
        >
          {active ? "Вернуться" : incoming ? "Перейти" : "Открыть"}
        </button>

        <button
          onClick={onHangUp}
          className="flex h-9 w-9 items-center justify-center rounded-xl border"
          style={{
            background: "rgba(239,68,68,0.18)",
            borderColor: "rgba(239,68,68,0.24)",
            color: "#FCA5A5",
          }}
        >
          <PhoneOff className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
