import { BadRequestError } from '../../common/errors';
import { getSupabaseServiceClient } from '../../config';
import {
  CodigoRef,
  codigoKey,
  findUnknownCodigos,
  SIEX_CATALOGOS,
  SiexCatalogoRow,
  SiexCatalogos,
  SiexCatalogosResponse,
} from './catalogos.types';

function emptyCatalogos(): SiexCatalogos {
  return Object.fromEntries(SIEX_CATALOGOS.map((c) => [c, []])) as unknown as SiexCatalogos;
}

export const catalogosService = {
  async getSiex(): Promise<SiexCatalogosResponse> {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('siex_catalogos')
      .select('catalogo, codigo, descripcion, version')
      .order('catalogo')
      .order('codigo');
    if (error) throw error;

    const catalogos = emptyCatalogos();
    let version: string | null = null;
    for (const row of (data ?? []) as SiexCatalogoRow[]) {
      catalogos[row.catalogo]?.push({ codigo: row.codigo, descripcion: row.descripcion });
      if (!version || row.version > version) version = row.version;
    }
    return { version, catalogos };
  },

  /** Rechaza la petición si algún código no existe en su catálogo oficial. */
  async assertCodigos(refs: CodigoRef[]): Promise<void> {
    if (refs.length === 0) return;
    const catalogos = [...new Set(refs.map((r) => r.catalogo))];
    const codigos = [...new Set(refs.map((r) => r.codigo))];

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('siex_catalogos')
      .select('catalogo, codigo')
      .in('catalogo', catalogos)
      .in('codigo', codigos);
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
