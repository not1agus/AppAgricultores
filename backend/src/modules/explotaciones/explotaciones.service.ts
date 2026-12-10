import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { getSupabaseServiceClient } from '../../config';
import { enTrozos } from '../../common/utils/trozos';
import { iuwsService } from '../iuws/iuws.service';
import type { ViaIuws } from '../iuws/iuws.types';
import { fincasService } from '../fincas/fincas.service';
import {
  type DgcExistente,
  type ParcelaParaEnlazar,
  type ReaExplotacion,
  claveRecinto,
  enlazarDgcs,
  leerRea,
  parcelasDesdeRecintos,
  planificarDgcs,
} from './explotaciones.rea';
import {
  type CreateExplotacionInput,
  type ResumenRea,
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

/**
 * Última lectura del REA de cada explotación. Como mucho una llamada a la Junta por
 * explotación y minuto: pulsar el botón varias veces, o crear las parcelas que faltan
 * justo después de traerlas, reutiliza la lectura. Sin datos personales (solo el NIF).
 */
const LECTURA_REA_MS = 60_000;
const lecturasRea = new Map<string, { rea: ReaExplotacion; via: ViaIuws; hasta: number }>();

const NOMBRE_ENTORNO = { integracion: 'pruebas (integración)', produccion: 'producción' } as const;

async function leerReaDeExplotacion(row: ExplotacionRow): Promise<{ rea: ReaExplotacion; via: ViaIuws }> {
  const guardada = lecturasRea.get(row.id);
  if (guardada && Date.now() < guardada.hasta) return { rea: guardada.rea, via: guardada.via };
  // Con el permiso del titular si se ha conectado; si no, como entidad habilitada.
  const { iuws, via } = await iuwsService.clientePara(row.id_titular);
  const rea = leerRea(await iuws.exportarRea(row.id_titular)).find((e) => e.codigoRea === row.codigo_rea);
  if (!rea) {
    throw new NotFoundError(
      `La Junta no tiene la explotación ${row.codigo_rea} a nombre del titular ${row.id_titular}. Revisa los dos datos.`,
      'REA_NO_ENCONTRADA',
    );
  }
  lecturasRea.set(row.id, { rea, via, hasta: Date.now() + LECTURA_REA_MS });
  return { rea, via };
}

async function parcelasDeFincas(fincaIds: string[]): Promise<Array<ParcelaParaEnlazar & { nombre: string }>> {
  if (fincaIds.length === 0) return [];
  const { data, error } = await getSupabaseServiceClient().from('parcelas').select('id, name, sigpac_ref').in('finca_id', fincaIds);
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id as string, nombre: p.name as string, sigpacRef: p.sigpac_ref as ParcelaParaEnlazar['sigpacRef'] }));
}

async function dgcsDeParcelas(parcelaIds: string[]): Promise<DgcExistente[]> {
  const filas: DgcExistente[] = [];
  for (const trozo of enTrozos(parcelaIds, 100)) {
    const { data, error } = await getSupabaseServiceClient()
      .from('dgcs')
      .select('id, parcela_id, orden, codigo_dgc, codigo_cultivo, origen, fecha_fin')
      .in('parcela_id', trozo);
    if (error) throw error;
    filas.push(...((data ?? []) as DgcExistente[]));
  }
  return filas;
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

  /**
   * Trae de la Junta los recintos (DGC) de la explotación y los enlaza con las parcelas
   * de sus fincas por la referencia SIGPAC. Con `fincaIdParaNuevas` crea antes, en esa
   * finca, una parcela por cada recinto que no tenga. No borra nada.
   */
  async sincronizarRea(id: string, userId: string, fincaIdParaNuevas?: string): Promise<ResumenRea> {
    const row = await assertDueno(id, userId);
    const { entorno } = await iuwsService.clientePara(row.id_titular);
    if (row.entorno !== entorno) {
      throw new BadRequestError(
        `Esta explotación es de ${NOMBRE_ENTORNO[row.entorno]} y Campolivo está conectado a ${NOMBRE_ENTORNO[entorno]}.`,
        'IUWS_OTRO_ENTORNO',
      );
    }
    if (row.entorno === 'produccion') {
      // Hasta comprobar que quien pide los datos es el titular (decisión pendiente antes de producción).
      throw new ForbiddenError('Traer los recintos de explotaciones reales todavía no está disponible.', 'REA_PRODUCCION_NO_DISPONIBLE');
    }
    const { rea, via } = await leerReaDeExplotacion(row);
    const supabase = getSupabaseServiceClient();
    const fincaIds = (await fincasDe([id])).get(id) ?? [];
    if (fincaIdParaNuevas && !fincaIds.includes(fincaIdParaNuevas)) {
      throw new BadRequestError('La finca tiene que estar enlazada con esta explotación.', 'FINCA_NO_ENLAZADA');
    }

    let parcelas = await parcelasDeFincas(fincaIds);
    let enlace = enlazarDgcs(parcelas, rea.dgcs);
    let parcelasCreadas = 0;
    if (fincaIdParaNuevas && enlace.sinParcela.length) {
      const nuevas = parcelasDesdeRecintos(enlace.sinParcela).map((p) => ({ ...p, finca_id: fincaIdParaNuevas }));
      const { error } = await supabase.from('parcelas').insert(nuevas);
      if (error) throw error;
      parcelasCreadas = nuevas.length;
      parcelas = await parcelasDeFincas(fincaIds);
      enlace = enlazarDgcs(parcelas, rea.dgcs);
    }

    const plan = planificarDgcs(enlace.enlazadas, await dgcsDeParcelas(parcelas.map((p) => p.id)));
    if (plan.insertar.length) {
      const { error } = await supabase.from('dgcs').insert(plan.insertar);
      if (error) throw error;
    }
    for (const { id: dgcId, cambios } of plan.actualizar) {
      const { error } = await supabase.from('dgcs').update(cambios).eq('id', dgcId);
      if (error) throw error;
    }

    const sincronizadoAt = new Date().toISOString();
    const { error } = await supabase
      .from('explotaciones')
      .update({ rea_sincronizado_at: sincronizadoAt, autorizacion_estado: 'autorizada', ca_explotacion: rea.caExplotacion ?? row.ca_explotacion })
      .eq('id', id);
    if (error) throw error;

    const nombre = new Map(parcelas.map((p) => [p.id, p.nombre]));
    const primerCultivo = (d: ReaExplotacion['dgcs'][number]) => d.cultivos[0] ?? null;
    return {
      codigoRea: rea.codigoRea,
      sincronizadoAt,
      parcelasCreadas,
      dgcsNuevas: plan.insertar.length,
      dgcsActualizadas: plan.actualizar.length,
      enlazadas: enlace.enlazadas.map(({ parcelaId, dgc }) => ({
        parcelaId,
        parcelaNombre: nombre.get(parcelaId) ?? '',
        codigoDgc: dgc.codigoDgc,
        cultivo: primerCultivo(dgc)?.cultivo ?? null,
        variedad: primerCultivo(dgc)?.variedad ?? null,
      })),
      sinParcela: enlace.sinParcela.map((dgc) => ({
        referencia: claveRecinto(dgc),
        codigoDgc: dgc.codigoDgc,
        superficieHa: dgc.superficieHa,
        cultivo: primerCultivo(dgc)?.cultivo ?? null,
        variedad: primerCultivo(dgc)?.variedad ?? null,
      })),
      parcelasSinDgc: enlace.parcelasSinDgc.map((pid) => ({ id: pid, nombre: nombre.get(pid) ?? '' })),
      yaNoEstan: plan.yaNoEstan.map((d) => ({ parcelaId: d.parcela_id, parcelaNombre: nombre.get(d.parcela_id) ?? '', codigoDgc: d.codigo_dgc ?? '' })),
      via,
    };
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
