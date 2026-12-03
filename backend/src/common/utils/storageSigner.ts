import { env, getSupabaseServiceClient } from '../../config';
import { checkStorageUrls, StorageBucket, storageObjectPath } from './storageUrl';
import { BadRequestError } from '../errors';

/** Lo que dura un enlace de foto que se entrega a la app. */
export const SIGNED_URL_TTL_S = 60 * 60;

/**
 * Para cada URL guardada devuelve un enlace firmado que caduca. Lo que no sea
 * de nuestro Storage (o ya no exista) se devuelve vacío: nunca se reenvía una
 * dirección ajena.
 */
export async function signStorageUrls(
  bucket: StorageBucket,
  urls: string[],
  expiresIn = SIGNED_URL_TTL_S,
): Promise<string[]> {
  const paths = urls.map((u) => storageObjectPath(u, env.SUPABASE_URL, bucket));
  const unique = [...new Set(paths.filter((p): p is string => p !== null))];
  if (unique.length === 0) return urls.map(() => '');

  const { data, error } = await getSupabaseServiceClient()
    .storage.from(bucket)
    .createSignedUrls(unique, expiresIn);
  if (error) throw error;

  const byPath = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) byPath.set(item.path, item.signedUrl);
  }
  return paths.map((p) => (p ? byPath.get(p) ?? '' : ''));
}

/**
 * Valida las fotos que manda el cliente (ver checkStorageUrls) y devuelve su
 * forma canónica, o lanza un 400.
 */
export function assertOwnPhotos(
  bucket: StorageBucket,
  urls: string[],
  userId: string,
  previous?: string[],
): string[] {
  const result = checkStorageUrls(urls, {
    supabaseUrl: env.SUPABASE_URL,
    bucket,
    userId,
    previous,
  });
  if (!result.ok) {
    throw new BadRequestError('La foto no es válida. Vuelve a subirla.', 'FOTO_NO_VALIDA');
  }
  return result.urls;
}
