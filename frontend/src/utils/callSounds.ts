const SOUND_BASE = "/sounds";

const SOUND_PATHS = {
  ringing: `${SOUND_BASE}/call-ringing.mp3`,
  connected: `${SOUND_BASE}/call-connected.mp3`,
  ended: `${SOUND_BASE}/call-ended.mp3`,
} as const;

let ringAudio: HTMLAudioElement | null = null;
let activeRingKind: "incoming" | "outgoing" | null = null;

function createAudio(src: string, loop = false): HTMLAudioElement {
  const audio = new Audio(src);
  audio.preload = "auto";
  audio.loop = loop;
  return audio;
}

function safePlay(audio: HTMLAudioElement) {
  audio.currentTime = 0;
  audio.play().catch((error) => {
    console.warn("[CALL_SOUND] Failed to play sound:", error);
  });
}

export function startCallRinging(kind: "incoming" | "outgoing") {
  if (activeRingKind === kind && ringAudio) return;
  stopCallRinging();
  activeRingKind = kind;
  ringAudio = createAudio(SOUND_PATHS.ringing, true);
  ringAudio.volume = kind === "incoming" ? 1 : 0.85;
  safePlay(ringAudio);
}

export function stopCallRinging() {
  activeRingKind = null;
  if (!ringAudio) return;
  ringAudio.pause();
  ringAudio.currentTime = 0;
  ringAudio = null;
}

export function playCallConnectedSound() {
  stopCallRinging();
  safePlay(createAudio(SOUND_PATHS.connected));
}

export function playCallEndedSound() {
  stopCallRinging();
  safePlay(createAudio(SOUND_PATHS.ended));
}
