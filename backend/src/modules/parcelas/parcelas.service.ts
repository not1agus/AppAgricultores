import { getSupabaseServiceClient } from '../../config';
import { NotFoundError } from '../../common/errors';
import { fincasService } from '../fincas/fincas.service';
import { sigpacService } from '../sigpac/sigpac.service';
import {
  CreateDgcInput,
  CreateParcelaFromSigpacInput,
  CreateParcelaInput,
  Dgc,
  DgcRow,
  Parcela,
  ParcelaRow,
  UpdateDgcInput,
  UpdateParcelaInput,
  errorDeBorrado,
  toDgc,
} from './parcelas.types';

const DGC_COLUMNS =
  'id, parcela_id, orden, codigo_dgc, codigo_dgc_ajena, codigo_cultivo, cultivo, variedad, sistema_explotacion, sist_cultivo, superficie_ha, fecha_inicio, fecha_fin, origen';

/** camelCase de la API → columnas de `dgcs`, solo lo que viene. */
function dgcPatch(input: CreateDgcInput | UpdateDgcInput): Record<string, unknown> {
  const columnas: Record<string, string> = {
    codigoDgc: 'codigo_dgc',
    codigoDgcAjena: 'codigo_dgc_ajena',
    codigoCultivo: 'codigo_cultivo',
    cultivo: 'cultivo',
    variedad: 'variedad',
    sistemaExplotacion: 'sistema_explotacion',
    sistCultivo: 'sist_cultivo',
    superficieHa: 'superficie_ha',
    fechaInicio: 'fecha_inicio',
    fechaFin: 'fecha_fin',
  };
  const patch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) if (v !== undefined && columnas[k]) patch[columnas[k]!] = v;
  return patch;
}

const PARCELA_COLUMNS =
  'id, finca_id, name, area_ha, sigpac_ref, geometry, codigo_dgc, codigo_cultivo_rea, created_at, updated_at';

function toParcela(row: ParcelaRow): Parcela {
  return {
    id: row.id,
    fincaId: row.finca_id,
    name: row.name,
    areaHa: row.area_ha === null ? null : Number(row.area_ha),
    sigpacRef: row.sigpac_ref,
    geometry: row.geometry,
    codigoDgc: row.codigo_dgc ?? null,
    codigoCultivoRea: row.codigo_cultivo_rea ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadParcelaOrThrow(parcelaId: string): Promise<ParcelaRow> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('parcelas')
    .select(PARCELA_COLUMNS)
    .eq('id', parcelaId)
    .single();
  if (error || !data) {
    throw new NotFoundError('Parcela no encontrada.', 'PARCELA_NOT_FOUND');
  }
  return data as ParcelaRow;
}

export const parcelasService = {
  async listByFinca(fincaId: string, userId: string): Promise<Parcela[]> {
    await fincasService.assertMember(fincaId, userId);
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('parcelas')
      .select(PARCELA_COLUMNS)
      .eq('finca_id', fincaId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => toParcela(row as ParcelaRow));
  },

  async getById(parcelaId: string, userId: string): Promise<Parcela> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertMember(row.finca_id, userId);
    return toParcela(row);
  },

  async create(userId: string, input: CreateParcelaInput): Promise<Parcela> {
    await fincasService.assertOwner(input.fincaId, userId);
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('parcelas')
      .insert({
        finca_id: input.fincaId,
        name: input.name,
        area_ha: input.areaHa ?? null,
        sigpac_ref: input.sigpacRef ?? null,
        geometry: input.geometry ?? null,
        codigo_dgc: input.codigoDgc ?? null,
        codigo_cultivo_rea: input.codigoCultivoRea ?? null,
      })
      .select(PARCELA_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new Error('Failed to create parcela');
    }
    return toParcela(data as ParcelaRow);
  },

  async createFromSigpac(
    userId: string,
    input: CreateParcelaFromSigpacInput,
  ): Promise<Parcela> {
    await fincasService.assertOwner(input.fincaId, userId);
    const result = await sigpacService.fetchByReference(input.reference);
    return parcelasService.create(userId, {
      fincaId: input.fincaId,
      name: input.name,
      areaHa: result.areaHa ?? undefined,
      sigpacRef: result.reference,
      geometry: result.geometry,
    });
  },

  async update(
    parcelaId: string,
    userId: string,
    input: UpdateParcelaInput,
  ): Promise<Parcela> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertOwner(row.finca_id, userId);

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch['name'] = input.name;
    if (input.areaHa !== undefined) patch['area_ha'] = input.areaHa;
    if (input.sigpacRef !== undefined) patch['sigpac_ref'] = input.sigpacRef;
    if (input.geometry !== undefined) patch['geometry'] = input.geometry;
    if (input.codigoDgc !== undefined) patch['codigo_dgc'] = input.codigoDgc;
    if (input.codigoCultivoRea !== undefined) patch['codigo_cultivo_rea'] = input.codigoCultivoRea;

    if (Object.keys(patch).length === 0) {
      return toParcela(row);
    }

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('parcelas')
      .update(patch)
      .eq('id', parcelaId)
      .select(PARCELA_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new NotFoundError('Parcela no encontrada.', 'PARCELA_NOT_FOUND');
    }
    return toParcela(data as ParcelaRow);
  },

  async listDgcs(parcelaId: string, userId: string): Promise<Dgc[]> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertMember(row.finca_id, userId);
    const { data, error } = await getSupabaseServiceClient()
      .from('dgcs')
      .select(DGC_COLUMNS)
      .eq('parcela_id', parcelaId)
      .order('orden');
    if (error) throw error;
    return (data ?? []).map((r) => toDgc(r as DgcRow));
  },

  async createDgc(parcelaId: string, userId: string, input: CreateDgcInput): Promise<Dgc> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertOwner(row.finca_id, userId);
    const supabase = getSupabaseServiceClient();
    const { count, error: e1 } = await supabase.from('dgcs').select('id', { count: 'exact', head: true }).eq('parcela_id', parcelaId);
    if (e1) throw e1;
    const { data, error } = await supabase
      .from('dgcs')
      .insert({ parcela_id: parcelaId, orden: (count ?? 0) + 1, origen: input.codigoDgcAjena ? 'alta' : 'manual', ...dgcPatch(input) })
      .select(DGC_COLUMNS)
      .single();
    if (error) throw error;
    return toDgc(data as DgcRow);
  },

  async updateDgc(parcelaId: string, dgcId: string, userId: string, input: UpdateDgcInput): Promise<Dgc> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertOwner(row.finca_id, userId);
    const { data, error } = await getSupabaseServiceClient()
      .from('dgcs')
      .update(dgcPatch(input))
      .eq('id', dgcId)
      .eq('parcela_id', parcelaId)
      .select(DGC_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundError('Recinto no encontrado.', 'DGC_NOT_FOUND');
    return toDgc(data as DgcRow);
  },

  async removeDgc(parcelaId: string, dgcId: string, userId: string): Promise<void> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertOwner(row.finca_id, userId);
    const { error } = await getSupabaseServiceClient().from('dgcs').delete().eq('id', dgcId).eq('parcela_id', parcelaId);
    if (error) throw errorDeBorrado(error, 'dgc');
  },

  async remove(parcelaId: string, userId: string): Promise<void> {
    const row = await loadParcelaOrThrow(parcelaId);
    await fincasService.assertOwner(row.finca_id, userId);
    const supabase = getSupabaseServiceClient();
    const { error } = await supabase.from('parcelas').delete().eq('id', parcelaId);
    if (error) throw errorDeBorrado(error, 'parcela');
  },
};
