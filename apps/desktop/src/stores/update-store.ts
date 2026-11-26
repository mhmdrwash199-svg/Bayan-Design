/** UI state for the in-app updater (no Tauri imports here). */
import { create } from 'zustand';

export type UpdatePhase = 'idle' | 'checking' | 'available' | 'up-to-date' | 'downloading' | 'installing' | 'error';

export interface UpdateState {
  phase: UpdatePhase;
  currentVersion: string | null;
  version: string | null;
  notes: string | null;
  releaseDate: string | null;
  downloadedBytes: number;
  totalBytes: number | null;
  error: string | null;
  lastChecked: string | null;
  patch: (partial: Partial<Omit<UpdateState, 'patch'>>) => void;
  resetProgress: () => void;
}

export const useUpdateStore = create<UpdateState>((set) => ({
  phase: 'idle',
  currentVersion: null,
  version: null,
  notes: null,
  releaseDate: null,
  downloadedBytes: 0,
  totalBytes: null,
  error: null,
  lastChecked: null,
  patch: (partial) => set(partial),
  resetProgress: () => set({ downloadedBytes: 0, totalBytes: null }),
}));
