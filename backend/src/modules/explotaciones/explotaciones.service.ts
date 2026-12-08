import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { getSupabaseServiceClient } from '../../config';
import { fincasService } from '../fincas/fincas.service';
import {
  type CreateExplotacionInput,
  type MedidasPreventivasInput,
  type Explotacion,
  type ExplotacionRow,
  type UpdateExplotacionInput,
  toExplotacion,
} from './explotaciones.types';

const COLUMNAS =
  'id, owner_id, nombre, entorno, ca_explotacion, id_titular, codigo_rea, codigo_siex, unidad_gestora, id_cuaderno, autorizacion_estado, rea_sincronizado_at, created_at, updated_at';

/** Error de Postgres por `unique (codigo_rea, entorno)`. */
const esDuplicado = (e: { code?: string } | null) => e?.code === '23505';

async function fincasDe(ids: string[]): Promise<Map<string, string[]>> {
  const m = new Map<string, string[]>(ids.map((id) => [id, []]));
  if (ids.length === 0) return m;
  const { data, error } = await getSupabaseServiceClient().from('fincas').select('id, explotacion_id').in('explotacion_id', ids);
  if (error) throw error;
  for (const f of data ?? []) m.get(f.explotacion_id as string)?.push(f.id as string);
  return m;
}

async function cargar(id: string): Promise<ExplotacionRow> {
  const { data, error } = await getSupabaseServiceClient().from('explotaciones').select(COLUMNAS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new NotFoundError('Explotación no encontrada.', 'EXPLOTACION_NOT_FOUND');
  return data as ExplotacionRow;
}

/** Permiso de un miembro (no dueño) para enviar; null si no es miembro. */
async function permisoMiembro(id: string, userId: string): Promise<boolean | null> {
  const { data, error } = await getSupabaseServiceClient()
    .from('explotacion_members')
    .select('puede_enviar_cue')
    .eq('explotacion_id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? Boolean(data.puede_enviar_cue) : null;
}

async function assertMiembro(id: string, userId: string): Promise<{ row: ExplotacionRow; puedeEnviar: boolean }> {
  const row = await cargar(id);
  if (row.owner_id === userId) return { row, puedeEnviar: true };
  const permiso = await permisoMiembro(id, userId);
  if (permiso === null) throw new NotFoundError('Explotación no encontrada.', 'EXPLOTACION_NOT_FOUND');
  return { row, puedeEnviar: permiso };
}

async function assertDueno(id: string, userId: string): Promise<ExplotacionRow> {
  const { row } = await assertMiembro(id, userId);
  if (row.owner_id !== userId) {
    throw new ForbiddenError('Solo el dueño de la explotación puede hacer esto.', 'FORBIDDEN_EXPLOTACION');
  }
  return row;
}

export const explotacionesService = {
  assertMiembro,
  assertDueno,

  async listForUser(userId: string): Promise<Explotacion[]> {
    const supabase = getSupabaseServiceClient();
    const [{ data: propias, error: e1 }, { data: miembro, error: e2 }] = await Promise.all([
      supabase.from('explotaciones').select(COLUMNAS).eq('owner_id', userId),
      supabase.from('explotacion_members').select(`puede_enviar_cue, explotaciones(${COLUMNAS})`).eq('user_id', userId),
    ]);
    if (e1) throw e1;
    if (e2) throw e2;
    const filas: Array<{ row: ExplotacionRow; puede: boolean }> = [
      ...((propias ?? []) as ExplotacionRow[]).map((row) => ({ row, puede: true })),
      ...((miembro ?? []) as unknown as Array<{ puede_enviar_cue: boolean; explotaciones: ExplotacionRow | null }>)
        .filter((m) => m.explotaciones && m.explotaciones.owner_id !== userId)
        .map((m) => ({ row: m.explotaciones as ExplotacionRow, puede: m.puede_enviar_cue })),
    ];
    const fincas = await fincasDe(filas.map((f) => f.row.id));
    return filas
      .map((f) => toExplotacion(f.row, userId, f.puede, fincas.get(f.row.id) ?? []))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async getById(id: string, userId: string): Promise<Explotacion> {
    const { row, puedeEnviar } = await assertMiembro(id, userId);
    const fincas = await fincasDe([id]);
    return toExplotacion(row, userId, puedeEnviar, fincas.get(id) ?? []);
  },

  async create(userId: string, input: CreateExplotacionInput): Promise<Explotacion> {
    const { data, error } = await getSupabaseServiceClient()
      .from('explotaciones')
      .insert({
        owner_id: userId,
        nombre: input.nombre,
        entorno: input.entorno,
        ca_explotacion: input.caExplotacion,
        id_titular: input.idTitular,
        codigo_rea: input.codigoRea,
        codigo_siex: input.codigoSiex ?? null,
      })
      .select(COLUMNAS)
      .single();
    if (esDuplicado(error)) {
      throw new ConflictError('Ya tienes una explotación con ese código REA en este entorno.', 'EXPLOTACION_DUPLICADA');
    }
    if (error) throw error;
    return toExplotacion(data as ExplotacionRow, userId, true, []);
  },

  async update(id: string, userId: string, input: UpdateExplotacionInput): Promise<Explotacion> {
    await assertDueno(id, userId);
    const cambios: Record<string, unknown> = {};
    if (input.nombre !== undefined) cambios.nombre = input.nombre;
    if (input.caExplotacion !== undefined) cambios.ca_explotacion = input.caExplotacion;
    if (input.idTitular !== undefined) cambios.id_titular = input.idTitular;
    if (input.codigoRea !== undefined) cambios.codigo_rea = input.codigoRea;
    if (input.codigoSiex !== undefined) cambios.codigo_siex = input.codigoSiex;
    const { error } = await getSupabaseServiceClient().from('explotaciones').update(cambios).eq('id', id);
    if (esDuplicado(error)) {
      throw new ConflictError('Ya tienes una explotación con ese código REA en este entorno.', 'EXPLOTACION_DUPLICADA');
    }
    if (error) throw error;
    return this.getById(id, userId);
  },

  /** Enlaza una finca con la explotación: hay que ser dueño de las dos. */
  async vincularFinca(id: string, userId: string, fincaId: string): Promise<Explotacion> {
    await assertDueno(id, userId);
    await fincasService.assertOwner(fincaId, userId);
    const { error } = await getSupabaseServiceClient().from('fincas').update({ explotacion_id: id }).eq('id', fincaId);
    if (error) throw error;
    return this.getById(id, userId);
  },

  async getMedidas(id: string, userId: string, anio: number): Promise<MedidasPreventivasInput> {
    await assertMiembro(id, userId);
    const { data, error } = await getSupabaseServiceClient()
      .from('explotacion_medidas_preventivas')
      .select('id_medida')
      .eq('explotacion_id', id)
      .eq('anio', anio)
      .order('id_medida');
    if (error) throw error;
    return { anio, medidas: (data ?? []).map((r) => r.id_medida as number) };
  },

  /** Sustituye las medidas de la campaña. Solo códigos vigentes del catálogo oficial. */
  async setMedidas(id: string, userId: string, input: MedidasPreventivasInput): Promise<MedidasPreventivasInput> {
    await assertDueno(id, userId);
    const supabase = getSupabaseServiceClient();
    if (input.medidas.length) {
      const { data, error } = await supabase
        .from('siex_catalogos')
        .select('codigo')
        .eq('catalogo', 'medida_preventiva')
        .eq('vigente', true)
        .in('codigo', input.medidas);
      if (error) throw error;
      const validas = new Set((data ?? []).map((r) => r.codigo as number));
      const mala = input.medidas.find((m) => !validas.has(m));
      if (mala !== undefined) {
        throw new BadRequestError(`La medida ${mala} no está en el catálogo oficial.`, 'MEDIDA_NO_VALIDA');
      }
    }
    const { error: e1 } = await supabase.from('explotacion_medidas_preventivas').delete().eq('explotacion_id', id).eq('anio', input.anio);
    if (e1) throw e1;
    if (input.medidas.length) {
      const { error: e2 } = await supabase
        .from('explotacion_medidas_preventivas')
        .insert(input.medidas.map((id_medida) => ({ explotacion_id: id, anio: input.anio, id_medida })));
      if (e2) throw e2;
    }
    return input;
  },
};
