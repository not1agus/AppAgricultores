import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const STORAGE_KEY = '@campolivo/onboarding_completed';

interface TutorialState {
  /** null while the flag is still being read from AsyncStorage. */
  hasCompleted: boolean | null;
  hydrate: () => Promise<void>;
  markCompleted: () => Promise<void>;
  reset: () => Promise<void>;
}

export const useTutorialStore = create<TutorialState>((set) => ({
  hasCompleted: null,

  async hydrate() {
    try {
      const value = await AsyncStorage.getItem(STORAGE_KEY);
      set({ hasCompleted: value === '1' });
    } catch {
      // Fail-safe: an unreadable flag must never trap the user in the tour.
      set({ hasCompleted: true });
    }
  },

  async markCompleted() {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Not persisted: the tour may show again next launch, but the user
      // is never blocked from leaving it now.
    }
    set({ hasCompleted: true });
  },

  async reset() {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // In-memory reset still lets the user replay the tour this session.
    }
    set({ hasCompleted: false });
  },
}));
