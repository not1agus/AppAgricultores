import { env, getSupabaseServiceClient } from '../../config';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors';
import { borrarFotos, fotosQuitadas } from '../../common/utils/storageFotos';
import { assertOwnPhotos, signStorageUrls } from '../../common/utils/storageSigner';
import { enTrozos } from '../../common/utils/trozos';
import { collectPages } from '../catalogos/catalogos.types';
import { catalogosService } from '../catalogos/catalogos.service';
import { onlyNewCodigos, siexCodigosOf } from '../catalogos/catalogos.types';
import { fincasService } from '../fincas/fincas.service';
import { dgcsDeTipo } from '../cue/cue.types';
import { validarDatosCue, validarDatosDgc } from '../cue/cue.secciones/secciones';
import { fitosanitarioDesdeTratamFito } from '../cue/cue.migracion-fito';
import type { TratamFitoDatos } from '../cue/cue.secciones/tratamFito.types';
import {
  Actividad,
  ActividadDgcInput,
  ActividadRow,
  ActividadType,
  CreateActividadInput,
  Fitosanitario,
  ListActividadesQuery,
  UpdateActividadInput,
  resolverDgcs,
  CambioActividad,
  camposCambiados,
  superficieTratadaExcedida,
} from './actividades.types';

const ACTIVIDAD_COLUMNS =
  'id, parcela_id, type, performed_at, description, cost_eur, photos, ' +
  'fitosanitario, datos_cue, campana_id, created_by, created_at, updated_at';

function toActividad(row: ActividadRow): Actividad {
  return {
    id: row.id,
    parcelaId: row.parcela_id,
    type: row.type,
    performedAt: row.performed_at,
    description: row.description,
    costEur: row.cost_eur === null ? null : Number(row.cost_eur),
    photos: row.photos ?? [],
    fitosanitario: row.fitosanitario ?? null,
    campanaId: row.campana_id ?? null,
    datosCue: row.datos_cue ?? null,
    dgcs: [],
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Verify a campaña exists and belongs to `fincaId`. The DB column has no
 * cross-table CHECK, so this guard is the integrity boundary: it stops a
 * grower from tagging an activity with a campaña of a different finca. */
/** Actividades listas para la app: las fotos van como enlaces firmados que caducan. */
async function present(rows: ActividadRow[]): Promise<Actividad[]> {
  const actividades = rows.map(toActividad);
  const dgcs = await dgcsDeActividades(actividades.map((a) => a.id));
  for (const a of actividades) a.dgcs = dgcs.get(a.id) ?? [];
  const all = actividades.flatMap((a) => a.photos);
  const signed = await signStorageUrls('actividades', all);
  let i = 0;
  return actividades.map((a) => ({
    ...a,
    photos: a.photos.map(() => signed[i++] ?? '').filter((u) => u !== ''),
  }));
}

async function presentOne(row: ActividadRow): Promise<Actividad> {
  const [actividad] = await present([row]);
  return actividad!;
}

async function assertCampanaInFinca(
  campanaId: string,
  fincaId: string,
): Promise<void> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('campanas')
    .select('finca_id')
    .eq('id', campanaId)
    .single();
  if (error || !data) {
    throw new NotFoundError('Campaña no encontrada.', 'CAMPANA_NOT_FOUND');
  }
  if ((data.finca_id as string) !== fincaId) {
    throw new BadRequestError(
      'La campaña no pertenece a la misma finca que la parcela',
      'CAMPANA_FINCA_MISMATCH',
    );
  }
}

interface ActividadWithFinca extends ActividadRow {
  parcelas: { finca_id: string };
}

async function dgcsDeActividades(ids: string[]): Promise<Map<string, Actividad['dgcs']>> {
  const m = new Map<string, Actividad['dgcs']>();
  if (ids.length === 0) return m;
  // En trozos de 100 ids (longitud de la URL) y por páginas (límite de 1000 filas).
  const data: { actividad_id: string; dgc_id: string; superficie_ha: number | string | null; datos: unknown }[] = [];
  for (const trozo of enTrozos(ids, 100)) {
    data.push(
      ...(await collectPages(async (from, to) => {
        const { data: pagina, error } = await getSupabaseServiceClient()
          .from('actividad_dgcs')
          .select('actividad_id, dgc_id, superficie_ha, datos')
          .in('actividad_id', trozo)
          .order('actividad_id')
          .order('dgc_id')
          .range(from, to);
        if (error) throw error;
        return (pagina ?? []) as typeof data;
      }, 1000)),
    );
  }
  for (const r of data) {
    const lista = m.get(r.actividad_id as string) ?? [];
    lista.push({
      dgcId: r.dgc_id as string,
      superficieHa: r.superficie_ha === null ? null : Number(r.superficie_ha),
      datos: (r.datos as Record<string, unknown>) ?? {},
    });
    m.set(r.actividad_id as string, lista);
  }
  return m;
}

/** Parcela y finca de cada DGC; error si alguna no existe o es de otra finca. */
async function parcelasDeDgcs(dgcs: ActividadDgcInput[], fincaEsperada?: string): Promise<{ parcelaId: string; fincaId: string }[]> {
  const dgcIds = dgcs.map((d) => d.dgcId);
  if (dgcIds.length === 0) return [];
  const { data, error } = await getSupabaseServiceClient()
    .from('dgcs')
    .select('id, parcela_id, superficie_ha, parcelas!inner(finca_id)')
    .in('id', dgcIds);
  if (error) throw error;
  const filas = (data ?? []) as unknown as {
    id: string;
    parcela_id: string;
    superficie_ha: number | string | null;
    parcelas: { finca_id: string };
  }[];
  const porId = new Map(filas.map((d) => [d.id, { parcelaId: d.parcela_id, fincaId: d.parcelas.finca_id }]));
  const excedida = superficieTratadaExcedida(
    dgcs,
    new Map(filas.map((d) => [d.id, d.superficie_ha === null ? null : Number(d.superficie_ha)])),
  );
  if (excedida) {
    throw new BadRequestError(
      `La superficie tratada no puede ser mayor que la del recinto (${excedida.maxHa.toLocaleString('es-ES')} ha).`,
      'DGC_SUPERFICIE_EXCEDIDA',
    );
  }
  const resultado = dgcIds.map((id) => porId.get(id));
  if (resultado.some((r) => !r)) throw new NotFoundError('Algún recinto de la Junta no existe.', 'DGC_NOT_FOUND');
  const fincas = new Set(resultado.map((r) => r!.fincaId));
  if (fincas.size > 1 || (fincaEsperada && !fincas.has(fincaEsperada))) {
    throw new BadRequestError('Todos los recintos tienen que ser de la misma finca.', 'DGC_FINCA_MISMATCH');
  }
  return resultado as { parcelaId: string; fincaId: string }[];
}

async function dgcIdsDeParcela(parcelaId: string): Promise<string[]> {
  const { data, error } = await getSupabaseServiceClient().from('dgcs').select('id').eq('parcela_id', parcelaId).order('orden');
  if (error) throw error;
  return (data ?? []).map((d) => d.id as string);
}

async function guardarDgcs(actividadId: string, dgcs: ActividadDgcInput[]): Promise<void> {
  const supabase = getSupabaseServiceClient();
  const { error: e1 } = await supabase.from('actividad_dgcs').delete().eq('actividad_id', actividadId);
  if (e1) throw e1;
  if (dgcs.length === 0) return;
  const { error } = await supabase.from('actividad_dgcs').insert(
    dgcs.map((d) => ({ actividad_id: actividadId, dgc_id: d.dgcId, superficie_ha: d.superficieHa ?? null, datos: d.datos ?? {} })),
  );
  if (error) throw error;
}

/** Valida datos_cue y los datos de cada DGC con el esquema de la sección del tipo. */
function datosCueValidados(tipo: ActividadType, datosCue: Record<string, unknown> | undefined | null, dgcs: ActividadDgcInput[] | undefined) {
  let datos: Record<string, unknown> | null | undefined = datosCue;
  if (datosCue) {
    const r = validarDatosCue(tipo, datosCue);
    if (!r.ok) throw new BadRequestError(`Datos del cuaderno no válidos: ${r.mensaje}`, 'DATOS_CUE_INVALIDOS');
    datos = r.datos;
  }
  const dgcsValidadas = dgcs?.map((d) => {
    if (!d.datos) return d;
    const r = validarDatosDgc(tipo, d.datos);
    if (!r.ok) throw new BadRequestError(`Datos del recinto no válidos: ${r.mensaje}`, 'DATOS_DGC_INVALIDOS');
    return { ...d, datos: r.datos };
  });
  return { datos, dgcs: dgcsValidadas };
}

/**
 * Tratamiento guardado con el formulario nuevo (datos del cuaderno): rellena también el
 * formato antiguo, que todavía leen la exportación en PDF/Excel y el aviso del plazo de
 * seguridad. undefined si no aplica (otro tipo, sin datos del cuaderno).
 */
async function fitoAntiguoDesdeCue(
  tipo: string,
  datos: Record<string, unknown> | null | undefined,
  dgcs: ActividadDgcInput[] | undefined,
): Promise<Fitosanitario | null | undefined> {
  if (tipo !== 'tratamiento_fitosanitario' || !datos) return undefined;
  const d = datos as TratamFitoDatos;
  const p = d.productos?.[0];
  const pares: Array<[string, number]> = [
    ...(p ? ([['unidad', p.unidad], ['tipo_producto', p.tipoProducto]] as Array<[string, number]>) : []),
    ...(d.problematica?.plagas ?? []).map((c): [string, number] => ['plaga', c]),
    ...(d.problematica?.enfermedades ?? []).map((c): [string, number] => ['enfermedad', c]),
    ...(d.problematica?.malasHierbas ?? []).map((c): [string, number] => ['mala_hierba', c]),
    ...(d.problematica?.reguladores ?? []).map((c): [string, number] => ['regulador', c]),
    ...(d.justificaciones ?? []).map((c): [string, number] => ['justificacion', c]),
    ...(d.eficacia !== undefined ? ([['eficacia', d.eficacia]] as Array<[string, number]>) : []),
  ];
  const nombres = new Map<string, string>();
  if (pares.length) {
    const { data, error } = await getSupabaseServiceClient()
      .from('siex_catalogos')
      .select('catalogo, codigo, descripcion')
      .in('catalogo', [...new Set(pares.map(([c]) => c))])
      .in('codigo', [...new Set(pares.map(([, n]) => n))]);
    if (error) throw error;
    for (const r of (data ?? []) as Array<{ catalogo: string; codigo: number; descripcion: string }>) {
      nombres.set(`${r.catalogo}:${r.codigo}`, r.descripcion);
    }
  }
  const estado = dgcs?.find((x) => typeof x.datos?.estadoFenologico === 'number')?.datos?.estadoFenologico;
  return fitosanitarioDesdeTratamFito(d, (c, n) => nombres.get(`${c}:${n}`), typeof estado === 'number' ? estado : null);
}

/** Comprobación en el servidor de cuántas DGC admite el tipo (al editar, zod no ve la fila). */
function assertCardinalidad(tipo: ActividadType, n: number): void {
  const c = dgcsDeTipo(tipo);
  if (c === 'ninguna' && n > 0) throw new BadRequestError('Esta actividad no lleva recintos de la Junta.', 'DGCS_NO_PERMITIDAS');
  if (c === 'exactamente_una' && n !== 1) {
    throw new BadRequestError('Esta actividad va sobre un solo recinto de la Junta.', 'DGCS_EXACTAMENTE_UNA');
  }
  if (c === 'al_menos_una' && n === 0) {
    throw new BadRequestError('Elige al menos un recinto de la Junta para esta actividad.', 'DGCS_AL_MENOS_UNA');
  }
}

async function getParcelaFincaId(parcelaId: string): Promise<string> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('parcelas')
    .select('finca_id')
    .eq('id', parcelaId)
    .single();
  if (error || !data) {
    throw new NotFoundError('Parcela no encontrada.', 'PARCELA_NOT_FOUND');
  }
  return data.finca_id as string;
}

async function loadWithFincaOrThrow(
  actividadId: string,
): Promise<ActividadWithFinca> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('actividades')
    .select(`${ACTIVIDAD_COLUMNS}, parcelas!inner(finca_id)`)
    .eq('id', actividadId)
    .single();
  if (error || !data) {
    throw new NotFoundError('Actividad no encontrada.', 'ACTIVIDAD_NOT_FOUND');
  }
  return data as unknown as ActividadWithFinca;
}

/**
 * La actividad ya creada con ese id por el mismo usuario (reenvío de la cola sin
 * conexión), o null si no existe. Un id de otro usuario es un choque: 409.
 */
async function existenteParaReenvio(id: string, userId: string): Promise<Actividad | null> {
  const { data, error } = await getSupabaseServiceClient().from('actividades').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = await loadWithFincaOrThrow(id);
  if (row.created_by !== userId) throw new ConflictError('Ese identificador ya está en uso.', 'ACTIVIDAD_ID_EN_USO');
  await fincasService.assertMember(row.parcelas.finca_id, userId);
  return presentOne(row);
}

async function assertCanMutate(
  row: ActividadWithFinca,
  userId: string,
  action: 'edit' | 'delete',
): Promise<void> {
  const role = await fincasService.assertMember(row.parcelas.finca_id, userId);
  if (row.created_by !== userId && role !== 'owner') {
    throw new ForbiddenError(
      `Solo quien la apuntó o el dueño de la finca pueden ${action === 'edit' ? 'editar' : 'borrar'} esta actividad.`,
      'FORBIDDEN_ACTIVIDAD',
    );
  }
}

export const actividadesService = {
  async list(userId: string, q: ListActividadesQuery): Promise<Actividad[]> {
    const supabase = getSupabaseServiceClient();
    let parcelaIds: string[];

    if (q.parcelaId) {
      const fincaId = await getParcelaFincaId(q.parcelaId);
      await fincasService.assertMember(fincaId, userId);
      parcelaIds = [q.parcelaId];
    } else if (q.fincaId) {
      await fincasService.assertMember(q.fincaId, userId);
      const { data, error } = await supabase
        .from('parcelas')
        .select('id')
        .eq('finca_id', q.fincaId);
      if (error) throw error;
      parcelaIds = (data ?? []).map((row) => row.id as string);
      if (parcelaIds.length === 0) return [];
    } else {
      // The zod refine() guarantees one is set; defensive guard for TS.
      return [];
    }

    let query = supabase
      .from('actividades')
      .select(ACTIVIDAD_COLUMNS)
      .in('parcela_id', parcelaIds)
      .order('performed_at', { ascending: false })
      .order('created_at', { ascending: false });

    if (q.from) query = query.gte('performed_at', q.from);
    if (q.to) query = query.lte('performed_at', q.to);
    if (q.type) query = query.eq('type', q.type);

    const { data, error } = await query;
    if (error) throw error;
    return present((data ?? []) as unknown as ActividadRow[]);
  },

  async getById(actividadId: string, userId: string): Promise<Actividad> {
    const row = await loadWithFincaOrThrow(actividadId);
    await fincasService.assertMember(row.parcelas.finca_id, userId);
    return presentOne(row);
  },

  async create(userId: string, input: CreateActividadInput): Promise<Actividad> {
    // Reenvío de la cola sin conexión: la actividad ya existe con el id del móvil.
    if (input.id) {
      const yaCreada = await existenteParaReenvio(input.id, userId);
      if (yaCreada) return yaCreada;
    }
    const deDgcs = await parcelasDeDgcs(input.dgcs ?? []);
    const parcelaId = input.parcelaId ?? deDgcs[0]?.parcelaId;
    if (!parcelaId) throw new BadRequestError('Falta la parcela.', 'PARCELA_REQUIRED');
    const fincaId = await getParcelaFincaId(parcelaId);
    await fincasService.assertMember(fincaId, userId);
    if (deDgcs.some((d) => d.fincaId !== fincaId)) {
      throw new BadRequestError('Todos los recintos tienen que ser de la misma finca.', 'DGC_FINCA_MISMATCH');
    }
    const validados = datosCueValidados(input.type, input.datosCue, input.dgcs);
    const dgcs = resolverDgcs({ ...input, dgcs: validados.dgcs }, input.dgcs ? [] : await dgcIdsDeParcela(parcelaId));

    if (input.campanaId !== undefined) {
      await assertCampanaInFinca(input.campanaId, fincaId);
    }
    await catalogosService.assertCodigos(siexCodigosOf(input.fitosanitario ?? null));

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('actividades')
      .insert({
        ...(input.id ? { id: input.id } : {}),
        parcela_id: parcelaId,
        type: input.type,
        performed_at: input.performedAt,
        description: input.description ?? null,
        cost_eur: input.costEur ?? null,
        photos: assertOwnPhotos('actividades', input.photos, userId),
        fitosanitario: input.fitosanitario ?? (await fitoAntiguoDesdeCue(input.type, validados.datos, validados.dgcs)) ?? null,
        datos_cue: validados.datos ?? null,
        campana_id: input.campanaId ?? null,
        created_by: userId,
      })
      .select(ACTIVIDAD_COLUMNS)
      .single();
    if (error?.code === '23505' && input.id) {
      // La misma petición llegó dos veces a la vez: gana la primera.
      const yaCreada = await existenteParaReenvio(input.id, userId);
      if (yaCreada) return yaCreada;
    }
    if (error || !data) {
      throw error ?? new Error('Failed to create actividad');
    }
    await guardarDgcs((data as unknown as { id: string }).id, dgcs);
    return presentOne(data as unknown as ActividadRow);
  },

  /**
   * `derivadaDeTicket`: la venta o la cosecha que salen de los tickets de almazara. Los
   * permisos ya se comprobaron sobre el ticket, y la cosecha la comparten tickets de
   * varias personas: basta con ser miembro de la finca.
   */
  async update(
    actividadId: string,
    userId: string,
    input: UpdateActividadInput,
    opts: { derivadaDeTicket?: boolean } = {},
  ): Promise<Actividad> {
    const row = await loadWithFincaOrThrow(actividadId);
    if (opts.derivadaDeTicket) await fincasService.assertMember(row.parcelas.finca_id, userId);
    else await assertCanMutate(row, userId, 'edit');
    if (input.fitosanitario !== undefined) {
      await catalogosService.assertCodigos(
        onlyNewCodigos(siexCodigosOf(input.fitosanitario), siexCodigosOf(row.fitosanitario)),
      );
    }

    const patch: Record<string, unknown> = {};
    if (input.type !== undefined) patch['type'] = input.type;
    if (input.performedAt !== undefined) patch['performed_at'] = input.performedAt;
    if (input.description !== undefined) patch['description'] = input.description;
    if (input.costEur !== undefined) patch['cost_eur'] = input.costEur;
    if (input.photos !== undefined) {
      patch['photos'] = assertOwnPhotos('actividades', input.photos, userId, row.photos ?? []);
    }
    if (input.fitosanitario !== undefined)
      patch['fitosanitario'] = input.fitosanitario;
    if (input.campanaId !== undefined) {
      // A non-null campanaId must belong to the actividad's finca; null
      // simply unlinks it.
      if (input.campanaId !== null) {
        await assertCampanaInFinca(input.campanaId, row.parcelas.finca_id);
      }
      patch['campana_id'] = input.campanaId;
    }

    // Cross-field guard: the DB CHECK constraint will reject a row where
    // fitosanitario is non-null and type != tratamiento_fitosanitario, but
    // we surface a clean 400 here instead of leaking a Postgres error. The
    // resulting type is `input.type ?? row.type`; the resulting fitosanitario
    // is `input.fitosanitario ?? row.fitosanitario` (undefined = unchanged).
    const resultingType = (input.type ?? row.type) as string;
    const resultingFito =
      input.fitosanitario !== undefined
        ? input.fitosanitario
        : (row.fitosanitario ?? null);
    if (
      resultingFito !== null &&
      resultingType !== 'tratamiento_fitosanitario'
    ) {
      throw new BadRequestError(
        'Los datos del tratamiento solo valen para un tratamiento fitosanitario.',
        'FITOSANITARIO_TYPE_MISMATCH',
      );
    }

    const validados = datosCueValidados(resultingType as ActividadType, input.datosCue, input.dgcs);
    if (input.datosCue !== undefined) patch['datos_cue'] = validados.datos ?? null;
    if (input.datosCue !== undefined && input.fitosanitario === undefined) {
      const antiguo = await fitoAntiguoDesdeCue(resultingType, validados.datos, validados.dgcs);
      // Si no sale completo (p. ej. sin plazo de seguridad), se queda el que ya había.
      if (antiguo || (antiguo === null && !row.fitosanitario)) patch['fitosanitario'] = antiguo;
    }
    // Quién edita, para el historial (el trigger lo lee de aquí; con service_role no hay auth.uid()).
    // Antes de tocar las DGC, para que sus filas del historial también lleven a este usuario.
    {
      const { error: e } = await getSupabaseServiceClient().from('actividades').update({ updated_by: userId }).eq('id', actividadId);
      if (e) throw e;
    }
    if (input.dgcs !== undefined) {
      assertCardinalidad(resultingType as ActividadType, input.dgcs.length);
      await parcelasDeDgcs(input.dgcs, row.parcelas.finca_id);
      await guardarDgcs(actividadId, validados.dgcs ?? input.dgcs);
    } else if (input.type !== undefined && dgcsDeTipo(input.type) === 'ninguna') {
      await guardarDgcs(actividadId, []);
    }

    if (Object.keys(patch).length === 0) {
      return presentOne(row);
    }

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('actividades')
      .update(patch)
      .eq('id', actividadId)
      .select(ACTIVIDAD_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new NotFoundError('Actividad no encontrada.', 'ACTIVIDAD_NOT_FOUND');
    }
    // Las fotos que se han quitado al editar se borran también del almacenamiento.
    if (patch['photos'] !== undefined) {
      await borrarFotos(supabase, env.SUPABASE_URL, 'actividades', fotosQuitadas(row.photos ?? [], patch['photos'] as string[]));
    }
    return presentOne(data as unknown as ActividadRow);
  },

  /** Quién cambió qué y cuándo (más reciente primero). Lo ve cualquier miembro de la finca. */
  async historial(actividadId: string, userId: string): Promise<CambioActividad[]> {
    const row = await loadWithFincaOrThrow(actividadId);
    await fincasService.assertMember(row.parcelas.finca_id, userId);
    const { data, error } = await getSupabaseServiceClient()
      .from('actividades_historial')
      .select('cambiado_at, tabla, operacion, antes, despues, users(email)')
      .eq('actividad_id', actividadId)
      .order('cambiado_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    return (
      (data ?? []) as unknown as {
        cambiado_at: string;
        tabla: CambioActividad['tabla'];
        operacion: CambioActividad['operacion'];
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown> | null;
        users: { email: string } | null;
      }[]
    ).map((h) => ({
      cambiadoAt: h.cambiado_at,
      usuarioEmail: h.users?.email ?? null,
      tabla: h.tabla,
      operacion: h.operacion,
      campos: camposCambiados(h.antes, h.despues),
    }));
  },

  async remove(actividadId: string, userId: string, opts: { derivadaDeTicket?: boolean } = {}): Promise<void> {
    const row = await loadWithFincaOrThrow(actividadId);
    if (opts.derivadaDeTicket) await fincasService.assertMember(row.parcelas.finca_id, userId);
    else await assertCanMutate(row, userId, 'delete');

    const supabase = getSupabaseServiceClient();
    const { error } = await supabase
      .from('actividades')
      .delete()
      .eq('id', actividadId);
    if (error) throw error;
    await borrarFotos(supabase, env.SUPABASE_URL, 'actividades', row.photos ?? []);
  },
};
