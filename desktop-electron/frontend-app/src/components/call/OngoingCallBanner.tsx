import { Phone, Radio } from "lucide-react";
import { CallParticipantStack } from "@/components/call/CallParticipantStack";
import type { GroupCallSnapshot } from "@/store/groupCallStore";

export function OngoingCallBanner({
  snapshot,
  compact = false,
  active = false,
  onJoin,
}: {
  snapshot: GroupCallSnapshot;
  compact?: boolean;
  active?: boolean;
  onJoin: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-2xl border px-3 py-3"
      style={{
        background: active ? "rgba(16,185,129,0.12)" : "rgba(90,156,255,0.1)",
        borderColor: active ? "rgba(16,185,129,0.24)" : "rgba(90,156,255,0.2)",
        boxShadow: "0 14px 28px rgba(0,0,0,0.12)",
      }}
    >
      <div
        className="flex h-10 w-10 items-center justify-center rounded-2xl"
        style={{
          background: "linear-gradient(135deg, rgba(90,156,255,0.34), rgba(16,185,129,0.22))",
          color: "#dbeafe",
        }}
      >
        {active ? <Phone className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold" style={{ color: "var(--t1)" }}>
          {active ? "Вы в звонке" : "Идёт звонок"}
        </div>
        <div className="truncate text-xs" style={{ color: "var(--t3)" }}>
          {snapshot.groupName} · {snapshot.participants.length} участник{snapshot.participants.length === 1 ? "" : snapshot.participants.length < 5 ? "а" : "ов"}
        </div>
      </div>

      {!compact && (
        <div className="hidden sm:block">
          <CallParticipantStack participants={snapshot.participants} limit={4} />
        </div>
      )}

      <button
        onClick={onJoin}
        className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-150 hover:translate-y-[-1px]"
        style={{
          background: active ? "rgba(255,255,255,0.08)" : "rgba(16,185,129,0.18)",
          borderColor: active ? "rgba(255,255,255,0.12)" : "rgba(16,185,129,0.24)",
          color: active ? "rgba(255,255,255,0.86)" : "#A7F3D0",
        }}
      >
        <Phone className="h-3.5 w-3.5" />
        {active ? "Вернуться" : "Присоединиться"}
      </button>
    </div>
  );
}
