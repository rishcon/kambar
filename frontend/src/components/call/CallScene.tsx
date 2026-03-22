import { MonitorUp, Phone, Users } from "lucide-react";
import { CallParticipantStack } from "@/components/call/CallParticipantStack";
import { CallStatusBadge } from "@/components/call/CallStatusBadge";
import { CallControls } from "@/components/call/CallControls";
import { useEffect, useRef } from "react";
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
  screenSharing,
  onToggleMute,
  onToggleScreenShare,
  onAccept,
  onDecline,
  onJoin,
  miniLabel,
  localStream,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  badge: string;
  participants: SceneParticipant[];
  isGroup?: boolean;
  muted?: boolean;
  screenSharing?: boolean;
  onToggleMute?: () => void;
  onToggleScreenShare?: () => void;
  onAccept?: () => void;
  onDecline: () => void;
  onJoin?: () => void;
  miniLabel?: string;
  localStream?: MediaStream | null;
}) {
  if (!open) return null;

  const localScreenShareActive = !!screenSharing && !!localStream && localStream.getVideoTracks().length > 0;
  const validRemoteStreams = participants.filter((p) => "stream" in p && (p as GCallParticipant).stream && (p as GCallParticipant).stream!.getVideoTracks().length > 0) as GCallParticipant[];
  const videoParticipants = [
    ...validRemoteStreams.map((p) => ({ id: p.userId, stream: p.stream!, username: p.username || "Аноним" })),
  ];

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
          {videoParticipants.length > 0 || localScreenShareActive ? (
            <div className="flex w-full flex-1 flex-col gap-4">
              {localScreenShareActive && (
                <div
                  className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left"
                  style={{
                    background: "linear-gradient(135deg, rgba(16,185,129,0.12), rgba(56,189,248,0.09))",
                    borderColor: "rgba(52,211,153,0.24)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-2xl"
                      style={{ background: "rgba(15,23,42,0.58)", color: "#A7F3D0" }}
                    >
                      <MonitorUp className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "#ECFDF5" }}>
                        Вы показываете экран
                      </p>
                      <p className="text-xs leading-5" style={{ color: "rgba(220,252,231,0.72)" }}>
                        Предпросмотр скрыт, чтобы не было эффекта бесконечного зеркала.
                      </p>
                    </div>
                  </div>
                  <div
                    className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
                    style={{ borderColor: "rgba(255,255,255,0.12)", color: "rgba(220,252,231,0.75)" }}
                  >
                    Screen Share
                  </div>
                </div>
              )}

              {videoParticipants.length > 0 ? (
                <div className="grid w-full flex-1 gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(videoParticipants.length, 3)}, minmax(0, 1fr))` }}>
                  {videoParticipants.map((vp) => (
                    <div key={vp.id} className="relative flex min-h-[220px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                      <VideoTarget stream={vp.stream} className="h-full w-full object-contain" />
                      <div className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-md">
                        {vp.username}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="flex min-h-[240px] flex-1 items-center justify-center rounded-[24px] border border-dashed border-white/12"
                  style={{ background: "rgba(2,6,23,0.28)" }}
                >
                  <div className="max-w-md text-center">
                    <div
                      className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px]"
                      style={{
                        background: "linear-gradient(135deg, rgba(16,185,129,0.18), rgba(56,189,248,0.12))",
                        color: "#A7F3D0",
                      }}
                    >
                      <MonitorUp className="h-7 w-7" />
                    </div>
                    <p className="text-lg font-semibold" style={{ color: "#ECFDF5" }}>
                      Демонстрация экрана активна
                    </p>
                    <p className="mt-2 text-sm leading-6" style={{ color: "rgba(226,232,240,0.66)" }}>
                      Когда зрители подключатся к звонку, их окно просмотра появится здесь. Ваш локальный экран мы специально не дублируем.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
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
                  style={{ color: "#F8FAFC", fontFamily: "var(--font-display)", letterSpacing: "-0.03em" }}
                >
                  {title}
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-6 sm:text-base" style={{ color: "rgba(226,232,240,0.68)" }}>
                  {subtitle}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="pb-1 pt-4">
          <CallControls
            muted={muted}
            screenSharing={screenSharing}
            onToggleMute={onToggleMute}
            onToggleScreenShare={onToggleScreenShare}
            onAccept={onAccept}
            onDecline={onDecline}
            onJoin={onJoin}
          />
        </div>
      </div>
    </div>
  );
}

function VideoTarget({ stream, className }: { stream: MediaStream; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return <video ref={ref} autoPlay playsInline muted className={className} />;
}
