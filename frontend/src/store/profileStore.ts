import { create } from "zustand";

interface PopoverAnchor {
  x: number;
  y: number;
}

interface ProfileState {
  // Mini popover
  popoverUserId: string | null;
  popoverAnchor: PopoverAnchor | null;
  // Full side panel
  panelUserId: string | null;

  openPopover: (userId: string, anchor: PopoverAnchor) => void;
  closePopover: () => void;
  openPanel: (userId: string) => void;
  closePanel: () => void;
}

export const useProfileStore = create<ProfileState>((set) => ({
  popoverUserId: null,
  popoverAnchor: null,
  panelUserId: null,

  openPopover: (userId, anchor) =>
    set({ popoverUserId: userId, popoverAnchor: anchor }),

  closePopover: () =>
    set({ popoverUserId: null, popoverAnchor: null }),

  openPanel: (userId) =>
    set({ panelUserId: userId, popoverUserId: null, popoverAnchor: null }),

  closePanel: () =>
    set({ panelUserId: null }),
}));
