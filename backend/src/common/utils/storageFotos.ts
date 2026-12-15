import type { SupabaseClient } from '@supabase/supabase-js';

import { logger } from './logger';
import { type StorageBucket, storageObjectPath } from './storageUrl';

/** Las fotos que había antes y ya no están (al editar). */
export function fotosQuitadas(antes: string[], despues: string[]): string[] {
  const quedan = new Set(despues);
  return antes.filter((u) => !quedan.has(u));
}

/** Rutas dentro del bucket, sin repetir; las URLs que no son de nuestro Storage se descartan. */
export function rutasDeFotos(urls: string[], bucket: StorageBucket, supabaseUrl: string): string[] {
  const rutas = urls.map((u) => storageObjectPath(u, supabaseUrl, bucket)).filter((p): p is string => p !== null);
  return [...new Set(rutas)];
}

/**
 * Borra del Storage las fotos de algo que ya se ha borrado de la base de datos. Si falla,
 * solo se apunta en el registro: lo importante (el borrado de los datos) ya está hecho.
 */
export async function borrarFotos(
  supabase: SupabaseClient,
  supabaseUrl: string,
  bucket: StorageBucket,
  urls: string[],
): Promise<void> {
  const rutas = rutasDeFotos(urls, bucket, supabaseUrl);
  if (rutas.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(rutas);
  if (error) logger.warn('fotos sin borrar', { bucket, cuantas: rutas.length });
}
