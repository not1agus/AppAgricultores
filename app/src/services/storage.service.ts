import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
// expo-file-system v19 reorganizó el top-level (cacheDirectory / EncodingType
// quedaron fuera). El subpath `/legacy` mantiene la API anterior 1:1; cuando
// reescribamos a la API nueva (Paths.cache, File.write...) podremos quitarla.
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabase';

const TICKETS_BUCKET = 'tickets';
const ACTIVIDADES_BUCKET = 'actividades';

function guessContentType(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) return 'image/heic';
  return 'image/jpeg';
}

function extFromContentType(contentType: string): string {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  if (contentType === 'image/heic') return 'heic';
  return 'jpg';
}

/**
 * Bytes y tipo de la imagen elegida. En el móvil se lee con expo-file-system; en el
 * navegador (versión web) esa función no existe y expo-image-picker da una URL
 * `blob:` o `data:`, que se lee con fetch.
 */
async function leerImagen(localUri: string): Promise<{ datos: ArrayBuffer; contentType: string }> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(localUri)).blob();
    return { datos: await blob.arrayBuffer(), contentType: blob.type || guessContentType(localUri) };
  }
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return { datos: decode(base64), contentType: guessContentType(localUri) };
}

/**
 * Reads a local image URI (from expo-image-picker), uploads it to the given
 * Supabase Storage bucket under "<auth.uid()>/<timestamp>-<rand>.<ext>" and
 * returns its "public-style" URL. The buckets are private: that URL is only
 * an identifier for the backend, which hands back signed links that expire.
 * Storage RLS rejects anything outside that folder.
 *
 * Each caller (tickets, actividades) gets its own thin wrapper below so it's
 * obvious at the call site which bucket is being written to.
 */
/** Lado mayor de las fotos que se suben: de sobra para leer un ticket y diez veces menos que la foto original. */
const LADO_MAXIMO = 2000;

/**
 * Reduce la foto antes de subirla (una foto de móvil pesa 3–5 MB; así baja a unos
 * cientos de KB). Si no se puede, se sube tal cual.
 */
async function reducirImagen(localUri: string): Promise<string> {
  try {
    const original = await manipulateAsync(localUri, []);
    const lado = Math.max(original.width, original.height);
    if (lado <= LADO_MAXIMO) return localUri;
    const resize = original.width >= original.height ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO };
    const reducida = await manipulateAsync(localUri, [{ resize }], { compress: 0.8, format: SaveFormat.JPEG });
    return reducida.uri;
  } catch {
    return localUri;
  }
}

async function uploadImage(bucket: string, localUri: string): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) throw new Error('No has iniciado sesión.');

  const { datos, contentType } = await leerImagen(await reducirImagen(localUri));
  const ext = extFromContentType(contentType);
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, datos, {
      contentType,
      upsert: false,
    });
  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export function uploadTicketImage(localUri: string): Promise<string> {
  return uploadImage(TICKETS_BUCKET, localUri);
}

export function uploadActividadImage(localUri: string): Promise<string> {
  return uploadImage(ACTIVIDADES_BUCKET, localUri);
}
