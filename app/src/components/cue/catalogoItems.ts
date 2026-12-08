import type { CatalogoItem } from '@/services/catalogos.service';

export type Catalogos = Record<string, CatalogoItem[] | undefined>;

/**
 * Códigos que se ofrecen en un selector: los vigentes, más los ya elegidos aunque el
 * FEGA los haya retirado (para que se vean y se puedan cambiar).
 */
export function opciones(catalogos: Catalogos, nombre: string, elegidos: number[] = []): CatalogoItem[] {
  const items = catalogos[nombre] ?? [];
  return items.filter((i) => i.vigente || elegidos.includes(i.codigo));
}
