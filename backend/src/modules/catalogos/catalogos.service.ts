import { BadRequestError } from '../../common/errors';
import { getSupabaseServiceClient } from '../../config';
import {
  CatalogoItem,
  CatalogosResponse,
  CodigoRef,
  codigoKey,
  collectPages,
  findUnknownCodigos,
  SIEX_CATALOGOS,
  SiexCatalogoRow,
  SiexCatalogos,
  SiexCatalogosResponse,
} from './catalogos.types';

/** Por debajo del máximo de filas por petición de Supabase (1000). */
const PAGE_SIZE = 1000;

function emptyCatalogos(): SiexCatalogos {
  return Object.fromEntries(SIEX_CATALOGOS.map((c) => [c, []])) as unknown as SiexCatalogos;
}

export const catalogosService = {
  async getSiex(): Promise<SiexCatalogosResponse> {
    const supabase = getSupabaseServiceClient();
    const rows = await collectPages(async (from, to) => {
      const { data, error } = await supabase
        .from('siex_catalogos')
        .select('catalogo, codigo, descripcion, version')
        .order('catalogo')
        .order('codigo')
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as SiexCatalogoRow[];
    }, PAGE_SIZE);

    const catalogos = emptyCatalogos();
    let version: string | null = null;
    for (const row of rows) {
      catalogos[row.catalogo]?.push({ codigo: row.codigo, descripcion: row.descripcion });
      if (!version || row.version > version) version = row.version;
    }
    return { version, catalogos };
  },

  /** Catálogos completos pedidos, con su última versión cargada. */
  async getCatalogos(nombres: string[]): Promise<CatalogosResponse> {
    const supabase = getSupabaseServiceClient();
    const rows = await collectPages(async (from, to) => {
      const { data, error } = await supabase
        .from('siex_catalogos')
        .select('catalogo, codigo, descripcion, vigente, extra')
        .in('catalogo', nombres)
        .order('catalogo')
        .order('codigo')
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as (CatalogoItem & { catalogo: string })[];
    }, PAGE_SIZE);

    const { data: versiones, error } = await supabase
      .from('siex_catalogos_versiones')
      .select('catalogo, version, cargado_at')
      .in('catalogo', nombres)
      .order('cargado_at', { ascending: false });
    if (error) throw error;

    const catalogos: CatalogosResponse['catalogos'] = Object.fromEntries(
      nombres.map((n) => [n, { version: null as string | null, items: [] as CatalogoItem[] }]),
    );
    for (const v of versiones ?? []) {
      const c = catalogos[v.catalogo as string];
      if (c && c.version === null) c.version = v.version as string;
    }
    for (const { catalogo, ...item } of rows) catalogos[catalogo]?.items.push(item);
    return { catalogos };
  },

  /** Rechaza la petición si algún código no existe o no está vigente en su catálogo oficial. */
  async assertCodigos(refs: CodigoRef[]): Promise<void> {
    if (refs.length === 0) return;
    const catalogos = [...new Set(refs.map((r) => r.catalogo))];
    const codigos = [...new Set(refs.map((r) => r.codigo))];

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('siex_catalogos')
      .select('catalogo, codigo')
      .in('catalogo', catalogos)
      .in('codigo', codigos)
      .eq('vigente', true);
    if (error) throw error;

    const known = new Set((data ?? []).map((r) => codigoKey(r as CodigoRef)));
    const unknown = findUnknownCodigos(refs, known);
    if (unknown.length > 0) {
      const first = unknown[0]!;
      throw new BadRequestError(
        `Código oficial no válido: ${first.catalogo} ${first.codigo}.`,
        'SIEX_CODIGO_INVALIDO',
      );
    }
  },
};
