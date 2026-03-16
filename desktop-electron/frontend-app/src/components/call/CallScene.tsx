import { Phone, Users } from "lucide-react";
import { CallParticipantStack } from "@/components/call/CallParticipantStack";
import { CallStatusBadge } from "@/components/call/CallStatusBadge";
import { CallControls } from "@/components/call/CallControls";
import type { CallPeer } from "@/store/callStore";
import type { GCallParticipant } from "@/store/groupCallStore";

type SceneParticipant = CallPeer | GCallParticipant;

export function CallScene({
  open,
  title,
  subtitle,
  badge,
  participants,
  isGroup = false,
  muted,
  onToggleMute,
  onAccept,
  onDecline,
  onJoin,
  miniLabel,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  badge: string;
  participants: SceneParticipant[];
  isGroup?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  onAccept?: () => void;
  onDecline: () => void;
  onJoin?: () => void;
  miniLabel?: string;
}) {
  if (!open) return null;

  return (
    <div
      className="relative overflow-hidden rounded-[28px] border"
      style={{
        background: "linear-gradient(180deg, rgba(17,24,39,0.92), rgba(10,14,24,0.92))",
        borderColor: "rgba(255,255,255,0.09)",
        boxShadow: "0 24px 70px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.08)",
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(circle at 20% 10%, rgba(90,156,255,0.2), transparent 30%), radial-gradient(circle at 80% 0%, rgba(16,185,129,0.12), transparent 28%)",
        }}
      />

      <div className="relative flex min-h-[360px] flex-col justify-between px-5 py-5 sm:px-8 sm:py-7">
        <div className="flex items-start justify-between gap-4">
          <CallStatusBadge label={badge} tone={onAccept || onJoin ? "neutral" : "success"} />
          {miniLabel && (
            <div
              className="hidden rounded-full border px-3 py-1 text-xs sm:block"
              style={{
                background: "rgba(255,255,255,0.06)",
                borderColor: "rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.72)",
              }}
            >
              {miniLabel}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <div className="mb-6 flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{
                background: "linear-gradient(135deg, rgba(90,156,255,0.32), rgba(124,131,245,0.2))",
                color: "rgba(255,255,255,0.86)",
              }}
            >
              {isGroup ? <Users className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
            </div>
          </div>

          <CallParticipantStack participants={participants} limit={6} large />

          <div className="mt-8 max-w-2xl">
            <h2
              className="text-3xl font-bold sm:text-4xl"
              style={{
                color: "#F8FAFC",
                fontFamily: "var(--font-display)",
                letterSpacing: "-0.03em",
              }}
            >
              {title}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 sm:text-base" style={{ color: "rgba(226,232,240,0.68)" }}>
              {subtitle}
            </p>
          </div>
        </div>

        <div className="pb-1 pt-4">
          <CallControls
            muted={muted}
            onToggleMute={onToggleMute}
            onAccept={onAccept}
            onDecline={onDecline}
            onJoin={onJoin}
          />
        </div>
      </div>
    </div>
  );
}
