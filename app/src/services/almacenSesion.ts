import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Dónde guarda Supabase la sesión. En el móvil va cifrada (Keychain en iOS,
 * Keystore en Android). SecureStore admite poco por valor, así que la sesión se
 * guarda en trozos. En la web no hay almacén cifrado: se usa el del navegador.
 */

const TROZO = 1800;
const claveCuantos = (clave: string): string => `${clave}.n`;
const claveTrozo = (clave: string, i: number): string => `${clave}.${i}`;

async function cuantos(clave: string): Promise<number> {
  const n = Number(await SecureStore.getItemAsync(claveCuantos(clave)));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

async function leer(clave: string): Promise<string | null> {
  const n = await cuantos(clave);
  if (n === 0) return null;
  const partes: string[] = [];
  for (let i = 0; i < n; i++) {
    const parte = await SecureStore.getItemAsync(claveTrozo(clave, i));
    if (parte === null) return null;
    partes.push(parte);
  }
  return partes.join('');
}

async function borrar(clave: string): Promise<void> {
  const n = await cuantos(clave);
  await SecureStore.deleteItemAsync(claveCuantos(clave));
  for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(claveTrozo(clave, i));
}

async function guardar(clave: string, valor: string): Promise<void> {
  await borrar(clave);
  const n = Math.max(1, Math.ceil(valor.length / TROZO));
  for (let i = 0; i < n; i++) {
    await SecureStore.setItemAsync(claveTrozo(clave, i), valor.slice(i * TROZO, (i + 1) * TROZO));
  }
  // El número de trozos va el último: si se corta a medias, no queda una sesión rota a la vista.
  await SecureStore.setItemAsync(claveCuantos(clave), String(n));
}

const cifrado = {
  async getItem(clave: string): Promise<string | null> {
    const valor = await leer(clave);
    if (valor !== null) return valor;
    // Sesiones guardadas antes sin cifrar: se pasan al almacén cifrado y se borran.
    const antigua = await AsyncStorage.getItem(clave);
    if (antigua !== null) {
      await guardar(clave, antigua);
      await AsyncStorage.removeItem(clave);
    }
    return antigua;
  },
  setItem: guardar,
  removeItem: borrar,
};

export const almacenSesion = Platform.OS === 'web' ? AsyncStorage : cifrado;
