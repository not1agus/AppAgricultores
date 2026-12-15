import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { env } from '@/config/env';
import { api } from '@/services/api';
import { mutationQueue } from '@/services/mutationQueue.service';
import { supabase } from '@/services/supabase';

export type UserRole = 'superadmin' | 'owner' | 'worker';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  isBlocked: boolean;
}

/** Lo que se perderá al borrar la cuenta. */
export interface ResumenBorrado {
  fincas: Array<{ id: string; name: string; otrosMiembros: number }>;
  explotaciones: number;
}

const BASE_WEB = env.API_BASE_URL.replace(/\/+$/, '');

/** Páginas públicas que sirve el backend (Google Play pide que existan en una web). */
export const URL_PRIVACIDAD = `${BASE_WEB}/privacidad`;
export const URL_BORRAR_CUENTA = `${BASE_WEB}/borrar-cuenta`;

/**
 * Lo que se conserva en el móvil al cerrar sesión: el aviso de que ya vio el tutorial y los
 * cambios hechos sin conexión que aún no se han subido (si vuelve a entrar, se suben).
 */
const SE_CONSERVAN = new Set(['@campolivo/onboarding_completed', 'app:mutationQueue:v1']);

/**
 * Al cerrar sesión se borra del móvil la caché sin conexión (fincas, parcelas, fichas con NIF
 * y ROPO…) y se cancelan los avisos programados, para que quien entre después no los vea.
 */
async function limpiarDatosLocales(): Promise<void> {
  try {
    const claves = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(claves.filter((k) => !SE_CONSERVAN.has(k)));
  } catch {}
  if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}

export const authService = {
  async signIn(email: string, password: string): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  },

  async signUp(email: string, password: string): Promise<void> {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    await limpiarDatosLocales();
    if (error) throw error;
  },

  /**
   * Invalidates the refresh tokens for ALL the user's sessions across every
   * device — useful when the user suspects their credentials may be
   * compromised. The local session is also cleared as a side effect, so
   * `onAuthStateChange` flips us back to the login stack automatically.
   */
  async signOutEverywhere(): Promise<void> {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    await limpiarDatosLocales();
    if (error) throw error;
  },

  /**
   * Re-verifies the current password before applying a change. Supabase's
   * updateUser doesn't require the current password (a long-standing
   * footgun), so we verify by attempting a sign-in with the active email
   * and the supplied current password — succeeds silently and refreshes
   * the session, fails with a clear error if the user mistypes.
   *
   * The session is not disrupted: signInWithPassword on an already-signed-in
   * user just rotates tokens for the same identity. After the password
   * change succeeds, the new password is the one accepted on next sign-in.
   */
  async updatePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const { data: sessionData } = await supabase.auth.getSession();
    const email = sessionData.session?.user.email;
    if (!email) {
      throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
    }
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyErr) {
      throw new Error('La contraseña actual no es correcta.');
    }
    const { error: updateErr } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (updateErr) throw updateErr;
  },

  /** Fetches the authenticated user profile from the backend (role, block status). */
  me(): Promise<AuthUser> {
    return api.get<AuthUser>('/auth/me');
  },

  resumenBorrado(): Promise<ResumenBorrado> {
    return api.get<ResumenBorrado>('/auth/cuenta/borrado');
  },

  /**
   * Borra la cuenta en el servidor y después todo lo guardado en este
   * dispositivo (sesión, caché sin conexión y cambios pendientes).
   */
  async borrarCuenta(): Promise<void> {
    await api.delete<{ borrada: true }>('/auth/cuenta', { body: { confirmacion: 'BORRAR' } });
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    await mutationQueue.clear().catch(() => undefined);
    await AsyncStorage.clear().catch(() => undefined);
  },
};
