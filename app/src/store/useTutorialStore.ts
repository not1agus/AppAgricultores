import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { supabase } from '@/services/supabase';

const STORAGE_KEY = '@campolivo/onboarding_completed';
/** En la cuenta (metadatos del usuario): así no vuelve a salir en otro móvil o navegador. */
const CLAVE_CUENTA = 'tutorial_visto';

interface TutorialState {
  /** null while the flag is still being read. */
  hasCompleted: boolean | null;
  hydrate: () => Promise<void>;
  markCompleted: () => Promise<void>;
}

export const useTutorialStore = create<TutorialState>((set) => ({
  hasCompleted: null,

  /**
   * Visto si lo dice este dispositivo o la cuenta. Hay que volver a llamarlo al iniciar
   * sesión: antes de entrar no se sabe de quién es la cuenta.
   */
  async hydrate() {
    set({ hasCompleted: null });
    try {
      if ((await AsyncStorage.getItem(STORAGE_KEY)) === '1') {
        set({ hasCompleted: true });
        return;
      }
      const { data } = await supabase.auth.getSession();
      const enCuenta = data.session?.user.user_metadata?.[CLAVE_CUENTA] === true;
      if (enCuenta) await AsyncStorage.setItem(STORAGE_KEY, '1').catch(() => undefined);
      set({ hasCompleted: enCuenta });
    } catch {
      // Fail-safe: an unreadable flag must never trap the user in the tour.
      set({ hasCompleted: true });
    }
  },

  async markCompleted() {
    set({ hasCompleted: true });
    await AsyncStorage.setItem(STORAGE_KEY, '1').catch(() => undefined);
    // Si no se puede guardar en la cuenta (sin conexión), al menos queda en este dispositivo.
    await supabase.auth.updateUser({ data: { [CLAVE_CUENTA]: true } }).catch(() => undefined);
  },
}));
