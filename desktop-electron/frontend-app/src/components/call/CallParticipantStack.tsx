import { Avatar } from "@/components/user/Avatar";
import type { GCallParticipant } from "@/store/groupCallStore";
import type { CallPeer } from "@/store/callStore";

type Participant = GCallParticipant | CallPeer;

function getParticipantName(participant: Participant): string {
  return "username" in participant ? participant.username : "";
}

function getParticipantAvatar(participant: Participant): string | undefined {
  return "avatarUrl" in participant ? participant.avatarUrl : undefined;
}

export function CallParticipantStack({
  participants,
  limit = 5,
  large = false,
}: {
  participants: Participant[];
  limit?: number;
  large?: boolean;
}) {
  if (participants.length === 0) return null;

  const visible = participants.slice(0, limit);
  const avatarSize = large ? "xl" : "lg";
  const overlap = large ? -18 : -10;

  return (
    <div className="flex items-center justify-center">
      {visible.map((participant, index) => (
        <div
          key={`${getParticipantName(participant)}-${index}`}
          className="relative"
          style={{
            marginLeft: index === 0 ? 0 : overlap,
            zIndex: visible.length - index,
            filter: large ? "drop-shadow(0 18px 35px rgba(0,0,0,0.35))" : "none",
          }}
          title={getParticipantName(participant)}
        >
          <div
            className="rounded-[22px] p-[3px]"
            style={{
              background: "linear-gradient(135deg, rgba(90,156,255,0.95), rgba(124,131,245,0.45), rgba(94,234,212,0.7))",
            }}
          >
            <Avatar
              src={getParticipantAvatar(participant)}
              name={getParticipantName(participant)}
              size={avatarSize}
              className={large ? "w-20 h-20 text-lg" : undefined}
            />
          </div>
        </div>
      ))}

      {participants.length > limit && (
        <div
          className="ml-3 flex items-center justify-center rounded-2xl border text-xs font-semibold"
          style={{
            width: large ? 48 : 36,
            height: large ? 48 : 36,
            background: "rgba(255,255,255,0.08)",
            borderColor: "rgba(255,255,255,0.14)",
            color: "rgba(255,255,255,0.82)",
          }}
        >
          +{participants.length - limit}
        </div>
      )}
    </div>
  );
}
