export type WSEventType =
  | "connected"
  | "ping" | "pong"
  | "subscribed"
  | "message.new" | "message.edit" | "message.delete"
  | "typing.start" | "typing.stop"
  | "presence.update"
  | "voice.user_joined" | "voice.user_left" | "voice.state_update"
  | "webrtc.signal"
  | "reaction.add" | "reaction.remove" | "poll.vote"
  | "friend.request" | "friend.accepted" | "friend.removed"
  | "call.invite" | "call.offer" | "call.answer"
  | "call.accept" | "call.reject" | "call.end" | "call.ice" | "call.busy"
  | "call.signal"
  | "gcall.join" | "gcall.leave" | "gcall.state"
  | "gcall.joined" | "gcall.peer_joined" | "gcall.peer_left"
  | "gcall.offer" | "gcall.answer" | "gcall.ice"
  | "gcall.ring" | "gcall.ended"
  | "error";

export interface WSEvent {
  type: WSEventType;
  payload?: Record<string, unknown>;
}

export interface WSMessage {
  type: string;
  payload?: Record<string, unknown>;
}
