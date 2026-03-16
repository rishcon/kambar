import { Phone, PhoneOff } from "lucide-react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/user/Avatar";
import { useCallStore } from "@/store/callStore";
import { useCall } from "@/hooks/useCall";
import { useChatStore } from "@/store/chatStore";
import { groupsApi } from "@/api/groups";
import { roomsApi } from "@/api/messages";
import type { Room } from "@/types/models";

async function openDmChatForCall(peerUserId: string, existingGroupId: string | null) {
  const chat = useChatStore.getState();
  let groupId = existingGroupId;
  let dmGroup = chat.groups.find((group) => group.id === existingGroupId)
    ?? chat.dmGroups.find((group) => group.id === existingGroupId)
    ?? null;

  if (!groupId || !dmGroup) {
    dmGroup = await groupsApi.startConversation(peerUserId);
    groupId = dmGroup.id;
  }

  const existingRooms = chat.rooms[groupId] || [];
  const rooms = existingRooms.length > 0 ? existingRooms : await roomsApi.getRooms(groupId);
  const firstRoom = (rooms as Room[]).find((room) => room.type !== "voice") ?? (rooms as Room[])[0] ?? null;

  if (!chat.groups.find((group) => group.id === dmGroup.id)) {
    chat.addGroup(dmGroup);
  }
  if (!chat.dmGroups.find((group) => group.id === dmGroup.id)) {
    chat.setDmGroups([...chat.dmGroups, dmGroup]);
  }

  chat.setRooms(groupId, rooms);
  chat.setNavTab("dms");
  chat.setActiveGroup(groupId);
  if (firstRoom) {
    chat.setActiveRoom(firstRoom.id);
  }

  useCallStore.getState().setTargetGroupId(groupId);
  useCallStore.getState().setShouldRenderInChat(true);
  useCallStore.getState().setShowIncomingBanner(false);
}

export function GlobalIncomingCallNotice() {
  const { mode, peer, targetGroupId, showIncomingBanner } = useCallStore();
  const activeGroupId = useChatStore((state) => state.activeGroupId);
  const { acceptIncoming, rejectCall } = useCall();

  if (mode !== "dm-incoming" || !peer || !showIncomingBanner || activeGroupId === targetGroupId) return null;

  return createPortal(
    <div className="fixed right-5 top-5 z-[99995] w-[min(420px,calc(100vw-24px))]">
      <div
        className="rounded-[24px] border p-4"
        style={{
          background: "linear-gradient(180deg, rgba(11,18,32,0.94), rgba(15,23,42,0.92))",
          borderColor: "rgba(90,156,255,0.22)",
          boxShadow: "0 28px 60px rgba(0,0,0,0.38)",
        }}
      >
        <div className="flex items-center gap-3">
          <Avatar src={peer.avatarUrl} name={peer.username} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(147,197,253,0.86)" }}>
              Входящий звонок
            </div>
            <div className="truncate text-base font-bold" style={{ color: "#F8FAFC" }}>
              {peer.username}
            </div>
            <div className="truncate text-xs" style={{ color: "rgba(255,255,255,0.6)" }}>
              Вам звонят. Можно принять сразу или отклонить вызов.
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            onClick={async () => {
              await openDmChatForCall(peer.userId, targetGroupId);
              await acceptIncoming();
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
            style={{
              background: "rgba(16,185,129,0.18)",
              borderColor: "rgba(16,185,129,0.24)",
              color: "#A7F3D0",
            }}
          >
            <Phone className="h-4 w-4" />
            Принять
          </button>

          <button
            onClick={rejectCall}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
            style={{
              background: "rgba(239,68,68,0.18)",
              borderColor: "rgba(239,68,68,0.24)",
              color: "#FCA5A5",
            }}
          >
            <PhoneOff className="h-4 w-4" />
            Отклонить
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
