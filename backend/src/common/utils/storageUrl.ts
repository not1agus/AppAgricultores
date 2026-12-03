/**
 * Direcciones de fotos guardadas en Supabase Storage.
 *
 * En la base de datos se guarda la forma "pública" de la URL como
 * identificador: `<supabase>/storage/v1/object/public/<bucket>/<uid>/<fichero>`.
 * Los buckets son privados, así que esa URL no sirve para descargar: el
 * backend entrega URLs firmadas que caducan. Aquí solo se valida y normaliza;
 * nunca se descarga nada de una URL que venga del cliente.
 */

export type StorageBucket = 'tickets' | 'actividades';

/** "<uid>/<fichero>", sin subcarpetas ni ficheros que empiecen por punto. */
const OBJECT_PATH_RE = /^[0-9a-f-]{36}\/[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** Ruta del objeto dentro del bucket, o null si la URL no es de nuestro Storage. */
export function storageObjectPath(
  url: string,
  supabaseUrl: string,
  bucket: StorageBucket,
): string | null {
  let parsed: URL;
  let base: URL;
  try {
    parsed = new URL(url);
    base = new URL(supabaseUrl);
  } catch {
    return null;
  }
  if (parsed.origin !== base.origin) return null;

  for (const kind of ['public', 'sign'] as const) {
    const prefix = `/storage/v1/object/${kind}/${bucket}/`;
    if (parsed.pathname.startsWith(prefix)) {
      const path = parsed.pathname.slice(prefix.length);
      return OBJECT_PATH_RE.test(path) ? path : null;
    }
  }
  return null;
}

export function canonicalStorageUrl(
  supabaseUrl: string,
  bucket: StorageBucket,
  path: string,
): string {
  return `${new URL(supabaseUrl).origin}/storage/v1/object/public/${bucket}/${path}`;
}

export type StorageUrlCheck = { ok: true; urls: string[] } | { ok: false; url: string };

/**
 * Valida las URLs de fotos que manda el cliente. Cada una debe ser de nuestro
 * Storage y del bucket indicado; las nuevas, además, de la carpeta del propio
 * usuario. Las que ya estaban guardadas (`previous`) se mantienen aunque las
 * subiera otro miembro de la finca. Devuelve las URLs en forma canónica.
 */
export function checkStorageUrls(
  urls: string[],
  opts: { supabaseUrl: string; bucket: StorageBucket; userId: string; previous?: string[] },
): StorageUrlCheck {
  const previous = new Set(opts.previous ?? []);
  const out: string[] = [];
  for (const url of urls) {
    const path = storageObjectPath(url, opts.supabaseUrl, opts.bucket);
    if (!path) return { ok: false, url };
    const canonical = canonicalStorageUrl(opts.supabaseUrl, opts.bucket, path);
    if (!path.startsWith(`${opts.userId}/`) && !previous.has(canonical)) {
      return { ok: false, url };
    }
    out.push(canonical);
  }
  return { ok: true, urls: out };
}
