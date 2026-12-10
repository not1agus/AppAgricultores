import { env, getSupabaseServiceClient } from '../../config';
import { AppError, BadRequestError, ForbiddenError, NotFoundError } from '../../common/errors';
import { explotacionesService } from '../explotaciones/explotaciones.service';
import { fincasService } from '../fincas/fincas.service';
import {
  type ActividadCue,
  type DgcDeActividad,
  type ExplotacionCue,
  type ParteConDatos,
  type ParteGuardada,
  type RepoPartes,
  asignarPartes,
  construirCuaderno,
  paraValidar,
  partirPorCultivo,
  serializarConElementos,
  serializarElemento,
} from './cue.builder';
import { type EstadoCue, avisosDeCatalogo, avisosDeElemento, calcularEstado, hashDe, referenciasDeCatalogo } from './cue.estado';
import { type Aviso, type CueSeccion, SECCION_POR_TIPO, SECCIONES_DATOS_EXPLOTACION, type TipoActividadCue } from './cue.types';
import { validarCuaderno } from './cue.validator';
import { type CatalogosMigracion, type Migracion, migrarFitosanitario } from './cue.migracion-fito';
import type { Fitosanitario } from '../actividades/actividades.types';
import { collectPages } from '../catalogos/catalogos.types';
import { MAX_LOTE_BYTES, estadoTrasResultado, explicarError, planEnvio, puedeComprobar, repartirEnLotes, resultadosDeEnvio } from './cue.cola';
import { clienteIuws } from './cue.iuws.servidor';
import { iuwsService } from '../iuws/iuws.service';
import type { ViaIuws } from '../iuws/iuws.types';

export interface EstadoParte {
  id: string;
  idAjena: number;
  claveCultivo: string;
  estado: EstadoCue;
  avisos: Aviso[];
}

export interface EstadoActividadCue {
  /** El peor estado de sus partes ('no_aplica' si no va al cuaderno). */
  estado: EstadoCue;
  partes: EstadoParte[];
  /** Avisos de la actividad en su conjunto (p. ej. la finca no tiene explotación). */
  avisos: Aviso[];
}

export interface ResumenExplotacionCue {
  porEstado: Partial<Record<EstadoCue, number>>;
  /** Hay partes pendientes (listas o incompletas): el plazo es mensual. */
  pendientes: number;
  /** Último día del mes en curso (AAAA-MM-DD). */
  plazo: string;
}

// ---------------------------------------------------------------------------
// cue_partes en Supabase
// ---------------------------------------------------------------------------

interface ParteRow {
  id: string;
  actividad_id: string | null;
  seccion: CueSeccion;
  clave_cultivo: string;
  id_ajena: number | string;
  borrar: boolean;
  estado: EstadoCue;
  ultimo_hash: string | null;
}

const aParte = (r: ParteRow): ParteGuardada & { estado: EstadoCue; ultimoHash: string | null } => ({
  id: r.id,
  actividadId: r.actividad_id ?? '',
  seccion: r.seccion,
  claveCultivo: r.clave_cultivo,
  idAjena: Number(r.id_ajena),
  borrar: r.borrar,
  estado: r.estado,
  ultimoHash: r.ultimo_hash,
});

const COLUMNAS_PARTE = 'id, actividad_id, seccion, clave_cultivo, id_ajena, borrar, estado, ultimo_hash';

export const repoPartes: RepoPartes = {
  async listar(actividadId) {
    const { data, error } = await getSupabaseServiceClient().from('cue_partes').select(COLUMNAS_PARTE).eq('actividad_id', actividadId);
    if (error) throw error;
    return ((data ?? []) as ParteRow[]).map(aParte);
  },
  async crear(actividadId, seccion, claveCultivo) {
    // upsert: si otra petición la creó a la vez, se reutiliza (unique actividad, seccion, clave).
    const { data, error } = await getSupabaseServiceClient()
      .from('cue_partes')
      .upsert({ actividad_id: actividadId, seccion, clave_cultivo: claveCultivo }, { onConflict: 'actividad_id,seccion,clave_cultivo' })
      .select(COLUMNAS_PARTE)
      .single();
    if (error) throw error;
    return aParte(data as ParteRow);
  },
  async marcarBorrar(id, borrar) {
    const { error } = await getSupabaseServiceClient().from('cue_partes').update({ borrar }).eq('id', id);
    if (error) throw error;
  },
};

// ---------------------------------------------------------------------------
// Lectura de la actividad
// ---------------------------------------------------------------------------

interface ActividadLeida {
  actividad: ActividadCue | null;
  tipo: TipoActividadCue;
  fincaId: string;
  explotacionId: string | null;
}

async function leerActividad(actividadId: string): Promise<ActividadLeida> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('actividades')
    .select('id, type, performed_at, datos_cue, explotacion_id, parcelas!inner(finca_id)')
    .eq('id', actividadId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new NotFoundError('Actividad no encontrada.', 'ACTIVIDAD_NOT_FOUND');
  const fila = data as unknown as {
    id: string;
    type: TipoActividadCue;
    performed_at: string;
    datos_cue: Record<string, unknown> | null;
    explotacion_id: string | null;
    parcelas: { finca_id: string };
  };
  const seccion = SECCION_POR_TIPO[fila.type];
  const base = { tipo: fila.type, fincaId: fila.parcelas.finca_id, explotacionId: fila.explotacion_id };
  if (!seccion) return { ...base, actividad: null };

  const { data: ad, error: e2 } = await supabase
    .from('actividad_dgcs')
    .select('superficie_ha, datos, dgcs!inner(id, codigo_dgc, codigo_dgc_ajena, codigo_cultivo, cultivo, variedad, superficie_ha)')
    .eq('actividad_id', actividadId);
  if (e2) throw e2;
  const dgcs: DgcDeActividad[] = (
    (ad ?? []) as unknown as {
      superficie_ha: number | string | null;
      datos: Record<string, unknown>;
      dgcs: {
        id: string;
        codigo_dgc: string | null;
        codigo_dgc_ajena: string | null;
        codigo_cultivo: string | null;
        cultivo: number | null;
        variedad: number | null;
        superficie_ha: number | string | null;
      };
    }[]
  ).map((r) => ({
    dgcId: r.dgcs.id,
    codigoDgc: r.dgcs.codigo_dgc,
    codigoDgcAjena: r.dgcs.codigo_dgc_ajena,
    codigoCultivo: r.dgcs.codigo_cultivo,
    cultivo: r.dgcs.cultivo,
    variedad: r.dgcs.variedad,
    superficieHa: r.superficie_ha !== null ? Number(r.superficie_ha) : r.dgcs.superficie_ha !== null ? Number(r.dgcs.superficie_ha) : null,
    datos: r.datos ?? {},
  }));
  const datos = fila.datos_cue ?? {};
  const fechaFin = typeof datos.fechaFin === 'string' ? datos.fechaFin : fila.performed_at;
  return {
    ...base,
    actividad: { id: fila.id, seccion, fechaInicio: fila.performed_at, fechaFin, dgcs, datos },
  };
}

/**
 * Cabecera del cuaderno. Con el permiso del productor particular, `UnidadGestora` es el
 * NIF del titular (Anexo VI, "Importación de datos en el cue").
 */
async function explotacionCue(explotacionId: string, anio?: number, comoProductor = false): Promise<ExplotacionCue> {
  const { data, error } = await getSupabaseServiceClient()
    .from('explotaciones')
    .select('ca_explotacion, id_titular, codigo_rea, codigo_siex, unidad_gestora, id_cuaderno')
    .eq('id', explotacionId)
    .single();
  if (error) throw error;
  let medidasPreventivas: number[] | undefined;
  if (anio !== undefined) {
    const { data: m, error: em } = await getSupabaseServiceClient()
      .from('explotacion_medidas_preventivas')
      .select('id_medida')
      .eq('explotacion_id', explotacionId)
      .eq('anio', anio)
      .order('id_medida');
    if (em) throw em;
    medidasPreventivas = (m ?? []).map((r) => r.id_medida as number);
  }
  return {
    medidasPreventivas,
    caExplotacion: data.ca_explotacion as string,
    idTitular: data.id_titular as string,
    codigoRea: data.codigo_rea as string,
    codigoSiex: (data.codigo_siex as string | null) ?? null,
    idCuaderno: data.id_cuaderno === null ? null : Number(data.id_cuaderno),
    unidadGestora: comoProductor
      ? (data.id_titular as string)
      : ((data.unidad_gestora as string | null) ?? env.CUE_UNIDAD_GESTORA_CIF ?? (data.id_titular as string)),
  };
}

async function codigosVigentes(catalogos: string[]): Promise<Set<string>> {
  if (catalogos.length === 0) return new Set();
  const { data, error } = await getSupabaseServiceClient()
    .from('siex_catalogos')
    .select('catalogo, codigo')
    .in('catalogo', catalogos)
    .eq('vigente', true);
  if (error) throw error;
  return new Set((data ?? []).map((r) => `${r.catalogo as string}:${r.codigo as number}`));
}

const ORDEN_GRAVEDAD: EstadoCue[] = ['incompleta', 'rechazada', 'lista', 'enviada', 'aceptada', 'borrada', 'no_aplica'];
const peor = (estados: EstadoCue[]): EstadoCue =>
  ORDEN_GRAVEDAD.find((e) => estados.includes(e)) ?? 'no_aplica';

const finDeMes = (hoy = new Date()): string => new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Servicio
// ---------------------------------------------------------------------------

export const cueService = {
  /**
   * Parte la actividad por cultivo, construye su JSON, lo valida y guarda el estado de
   * cada parte. Lo puede pedir cualquier miembro de la finca.
   */
  async estadoActividad(actividadId: string, userId: string): Promise<EstadoActividadCue> {
    const leida = await leerActividad(actividadId);
    await fincasService.assertMember(leida.fincaId, userId);
    return (await evaluarActividad(actividadId, leida)).resultado;
  },

  enviar: (explotacionId: string, userId: string) => enviarExplotacion(explotacionId, userId),
  envios: (explotacionId: string, userId: string) => verEnvios(explotacionId, userId, false),
  comprobar: (explotacionId: string, userId: string) => verEnvios(explotacionId, userId, true),

  /**
   * Propuesta de datos del cuaderno a partir del tratamiento antiguo (formulario
   * fitosanitario). null si la actividad ya tiene datos del cuaderno o no es un tratamiento.
   */
  propuestaDesdeFitosanitario: propuestaDesdeFitosanitario,

  /** Cuántas partes hay en cada estado en la explotación y el plazo del mes. */
  async resumenExplotacion(explotacionId: string, userId: string): Promise<ResumenExplotacionCue> {
    await explotacionesService.assertMiembro(explotacionId, userId);
    return resumenDe(explotacionId);
  },
};

// ---------------------------------------------------------------------------
// Evaluación de una actividad: partes, JSON, avisos y estado
// ---------------------------------------------------------------------------

interface Evaluacion {
  resultado: EstadoActividadCue;
  /** JSON (texto) y hash del elemento de cada parte, por id de parte. */
  elementos: Map<string, { texto: string; hash: string }>;
}

async function evaluarActividad(actividadId: string, leida: ActividadLeida): Promise<Evaluacion> {
    const elementos = new Map<string, { texto: string; hash: string }>();
    if (!leida.actividad) return { resultado: { estado: 'no_aplica', partes: [], avisos: [] }, elementos };

    const guardadas = await asignarPartes(repoPartes, actividadId, partirPorCultivo(leida.actividad));
    const conEstado = new Map((await repoPartes.listar(actividadId)).map((p) => [p.id, p as ReturnType<typeof aParte>]));
    const partes = partirPorCultivo(leida.actividad);

    if (!leida.explotacionId) {
      const aviso: Aviso = {
        ruta: 'CUADERNO[0]',
        nivel: 'obligatorio',
        mensaje: 'Falta la explotación de la finca: créala en Editar finca → Cuaderno de la Junta.',
      };
      return {
        elementos,
        resultado: {
          estado: 'incompleta',
          avisos: [aviso],
          partes: guardadas.map((g) => ({ id: g.id, idAjena: g.idAjena, claveCultivo: g.claveCultivo, estado: 'incompleta', avisos: [] })),
        },
      };
    }

    const explotacion = await explotacionCue(leida.explotacionId, Number(leida.actividad.fechaInicio.slice(0, 4)));
    const conDatos: ParteConDatos[] = guardadas.map((g) => ({
      seccion: g.seccion,
      claveCultivo: g.claveCultivo,
      dgcs: partes.find((p) => p.claveCultivo === g.claveCultivo && p.seccion === g.seccion)?.dgcs ?? [],
      idAjena: g.idAjena,
      borrar: g.borrar,
      actividad: leida.actividad!,
    }));
    const cuaderno = construirCuaderno(explotacion, conDatos);
    const validable = paraValidar(cuaderno);
    const refs = referenciasDeCatalogo(validable);
    const avisos = [
      ...validarCuaderno(validable),
      ...avisosDeCatalogo(refs, await codigosVigentes([...new Set(refs.map((r) => r.catalogo))])),
    ];

    const bloque = (s: CueSeccion) => ((SECCIONES_DATOS_EXPLOTACION as readonly string[]).includes(s) ? 'DatosExplotacion' : 'ActividadesExplotacion');
    const indicePorSeccion = new Map<string, number>();
    const resultado: EstadoParte[] = [];
    const supabase = getSupabaseServiceClient();
    for (const p of conDatos) {
      const i = indicePorSeccion.get(p.seccion) ?? 0;
      indicePorSeccion.set(p.seccion, i + 1);
      const prefijo = `CUADERNO[0].${bloque(p.seccion)}.${p.seccion}[${i}]`;
      const suyos = avisosDeElemento(avisos, prefijo, p.borrar);
      const elemento = (cuaderno.CUADERNO[0]![bloque(p.seccion)] as Record<string, unknown[]>)[p.seccion]![i];
      const guardada = conEstado.get(guardadas.find((g) => g.idAjena === p.idAjena)!.id)!;
      const hash = hashDe(elemento);
      const estado = calcularEstado(guardada, hash, suyos);
      if (estado !== guardada.estado) {
        const { error } = await supabase.from('cue_partes').update({ estado }).eq('id', guardada.id);
        if (error) throw error;
      }
      if (!p.borrar) elementos.set(guardada.id, { texto: serializarElemento(elemento), hash });
      resultado.push({ id: guardada.id, idAjena: p.idAjena, claveCultivo: p.claveCultivo, estado, avisos: suyos });
    }
    return {
      elementos,
      resultado: { estado: peor(resultado.filter((r) => r.estado !== 'borrada').map((r) => r.estado)), partes: resultado, avisos: [] },
    };
}

async function propuestaDesdeFitosanitario(actividadId: string, userId: string): Promise<Migracion | null> {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('actividades')
      .select('type, fitosanitario, datos_cue, parcelas!inner(finca_id)')
      .eq('id', actividadId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundError('Actividad no encontrada.', 'ACTIVIDAD_NOT_FOUND');
    const fila = data as unknown as {
      type: string;
      fitosanitario: Fitosanitario | null;
      datos_cue: unknown;
      parcelas: { finca_id: string };
    };
    await fincasService.assertMember(fila.parcelas.finca_id, userId);
    if (fila.type !== 'tratamiento_fitosanitario' || !fila.fitosanitario || fila.datos_cue) return null;

    const nombres = ['plaga', 'enfermedad', 'mala_hierba', 'regulador', 'justificacion', 'eficacia'] as const;
    // Más de 1000 filas entre los seis: se leen por páginas (límite de Supabase).
    const filas = await collectPages(async (from, to) => {
      const { data: pagina, error: e2 } = await supabase
        .from('siex_catalogos')
        .select('catalogo, codigo, descripcion')
        .in('catalogo', [...nombres])
        .eq('vigente', true)
        .order('catalogo')
        .order('codigo')
        .range(from, to);
      if (e2) throw e2;
      return pagina ?? [];
    }, 1000);
    const catalogos = Object.fromEntries(nombres.map((n) => [n, [] as { codigo: number; descripcion: string }[]])) as CatalogosMigracion;
    for (const f of (filas ?? []) as { catalogo: keyof CatalogosMigracion; codigo: number; descripcion: string }[]) {
      catalogos[f.catalogo]?.push({ codigo: f.codigo, descripcion: f.descripcion });
    }
    return migrarFitosanitario(fila.fitosanitario, catalogos);
}

// ---------------------------------------------------------------------------
// Resumen, envío y respuestas de la Junta
// ---------------------------------------------------------------------------

const TROZO_IN = 200;

async function idsDeActividades(explotacionId: string): Promise<Array<{ id: string }>> {
  const { data, error } = await getSupabaseServiceClient().from('actividades').select('id').eq('explotacion_id', explotacionId);
  if (error) throw error;
  return (data ?? []) as Array<{ id: string }>;
}

interface ParteFila extends ParteRow {
  ultimo_enviado: string | null;
  motivo_rechazo: string | null;
}
const COLUMNAS_PARTE_ENVIO = `${COLUMNAS_PARTE}, ultimo_enviado, motivo_rechazo`;

/** Partes de las actividades de la explotación más sus "tumbas" (actividades borradas). */
async function partesDeExplotacion(explotacionId: string, actividadIds: string[]): Promise<ParteFila[]> {
  const supabase = getSupabaseServiceClient();
  const filas: ParteFila[] = [];
  for (let i = 0; i < actividadIds.length; i += TROZO_IN) {
    const { data, error } = await supabase.from('cue_partes').select(COLUMNAS_PARTE_ENVIO).in('actividad_id', actividadIds.slice(i, i + TROZO_IN));
    if (error) throw error;
    filas.push(...((data ?? []) as ParteFila[]));
  }
  const { data, error } = await supabase.from('cue_partes').select(COLUMNAS_PARTE_ENVIO).eq('explotacion_id', explotacionId).is('actividad_id', null);
  if (error) throw error;
  filas.push(...((data ?? []) as ParteFila[]));
  return filas;
}

async function resumenDe(explotacionId: string): Promise<ResumenExplotacionCue> {
  const actividades = await idsDeActividades(explotacionId);
  const partes = await partesDeExplotacion(explotacionId, actividades.map((a) => a.id));
  const porEstado: Partial<Record<EstadoCue, number>> = {};
  for (const r of partes) porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;
  return { porEstado, pendientes: (porEstado.lista ?? 0) + (porEstado.incompleta ?? 0), plazo: finDeMes() };
}

/** Tipo que ya no va al cuaderno: lo enviado se borra en la Junta, lo demás se quita. */
async function retirarPartes(actividadId: string): Promise<void> {
  const supabase = getSupabaseServiceClient();
  const { error: e1 } = await supabase.from('cue_partes').delete().eq('actividad_id', actividadId).is('ultimo_enviado', null);
  if (e1) throw e1;
  const { error: e2 } = await supabase
    .from('cue_partes')
    .update({ borrar: true, estado: 'lista' })
    .eq('actividad_id', actividadId)
    .eq('borrar', false);
  if (e2) throw e2;
}

async function assertPuedeEnviar(explotacionId: string, userId: string): Promise<{ entorno: string; id_titular: string }> {
  const { row, puedeEnviar } = await explotacionesService.assertMiembro(explotacionId, userId);
  if (!puedeEnviar) {
    throw new ForbiddenError('No tienes permiso para enviar el cuaderno de esta explotación a la Junta.', 'CUE_SIN_PERMISO');
  }
  return row as { entorno: string; id_titular: string };
}

export interface ResultadoEnvio {
  /** Anotaciones mandadas a la Junta en este envío. */
  enviadas: number;
  /** Peticiones hechas a `crear` (una por lote de 2 MB). */
  peticiones: number;
}

async function enviarExplotacion(explotacionId: string, userId: string): Promise<ResultadoEnvio> {
  const row = await assertPuedeEnviar(explotacionId, userId);
  // Con el permiso del titular si se ha conectado; si no, como entidad habilitada.
  const { iuws, entorno, via } = await iuwsService.clientePara(row.id_titular);
  if (row.entorno !== entorno) {
    throw new BadRequestError('Esta explotación es de otro entorno (real o de pruebas) que el de la conexión con la Junta.', 'IUWS_OTRO_ENTORNO');
  }

  // Partes al día: se recalculan todas las actividades de la explotación antes de mandar.
  const actividades = await idsDeActividades(explotacionId);
  const elementos = new Map<string, { texto: string; hash: string }>();
  for (const { id } of actividades) {
    const leida = await leerActividad(id);
    if (!leida.actividad) {
      await retirarPartes(id);
      continue;
    }
    for (const [parteId, e] of (await evaluarActividad(id, leida)).elementos) elementos.set(parteId, e);
  }

  const partes = await partesDeExplotacion(explotacionId, actividades.map((a) => a.id));
  const plan = planEnvio(
    partes.map((p) => ({
      id: p.id,
      seccion: p.seccion,
      idAjena: Number(p.id_ajena),
      estado: p.estado,
      borrar: p.borrar,
      ultimoEnviado: p.ultimo_enviado,
      elemento: elementos.get(p.id)?.texto ?? null,
    })),
  );
  if (plan.length === 0) return { enviadas: 0, peticiones: 0 };

  const explotacion = await explotacionCue(explotacionId, new Date().getUTCFullYear(), via === 'productor');
  const base = Buffer.byteLength(serializarConElementos(explotacion, []));
  const lotes = repartirEnLotes(plan, (e) => Buffer.byteLength(e.texto), base, MAX_LOTE_BYTES);
  const supabase = getSupabaseServiceClient();
  let enviadas = 0;

  for (const lote of lotes) {
    const { idPeticion } = await iuws.crear(serializarConElementos(explotacion, lote));
    const { data: envio, error } = await supabase
      .from('cue_envios')
      .insert({ explotacion_id: explotacionId, id_peticion: idPeticion, enviado_por: userId, via })
      .select('id')
      .single();
    if (error) throw error;
    const envioId = (envio as { id: string }).id;
    const { error: e2 } = await supabase.from('cue_envio_partes').insert(lote.map((p, orden) => ({ envio_id: envioId, parte_id: p.id, orden })));
    if (e2) throw e2;
    for (const p of lote) {
      const cambios: Record<string, unknown> = { estado: 'enviada', motivo_rechazo: null, explotacion_id: explotacionId };
      if (!p.borrar) {
        cambios.ultimo_enviado = p.texto;
        cambios.ultimo_hash = elementos.get(p.id)!.hash;
      }
      const { error: e3 } = await supabase.from('cue_partes').update(cambios).eq('id', p.id);
      if (e3) throw e3;
    }
    enviadas += lote.length;
  }
  return { enviadas, peticiones: lotes.length };
}

export interface EnvioCue {
  id: string;
  enviadoAt: string;
  /** null mientras la Junta no lo ha procesado. */
  codigoResultado: string | null;
  anotaciones: number;
  /** Con qué llave salió: el permiso del productor o Campolivo como entidad. */
  via: ViaIuws;
}

export interface RechazoCue {
  parteId: string;
  /** null si la actividad ya se borró en Campolivo (era un Borrar). */
  actividadId: string | null;
  fincaId: string | null;
  idAjena: number;
  motivo: string;
}

export interface EnviosExplotacionCue {
  resumen: ResumenExplotacionCue;
  puedeEnviar: boolean;
  /** Anotaciones borradas en Campolivo que faltan por borrar en la Junta. */
  pendientesDeBorrar: number;
  /** Desde el día 20 del mes, si queda algo por enviar. */
  recordatorio: boolean;
  envios: EnvioCue[];
  rechazos: RechazoCue[];
}

interface EnvioFila {
  id: string;
  id_peticion: string | null;
  enviado_at: string;
  codigo_resultado: string | null;
  comprobado_at: string | null;
  via: 'entidad' | 'productor';
}

const RESULTADOS_VALIDOS = new Set(['OK', 'PARCIAL', 'FALLO']);

/** Pregunta a la Junta por un envío sin resultado (como mucho una vez por minuto). */
async function comprobarEnvio(envio: EnvioFila, explotacionId: string, nifTitular: string): Promise<void> {
  if (envio.codigo_resultado || !envio.id_peticion || !puedeComprobar(envio.comprobado_at)) return;
  const supabase = getSupabaseServiceClient();
  const { error: e0 } = await supabase.from('cue_envios').update({ comprobado_at: new Date().toISOString() }).eq('id', envio.id);
  if (e0) throw e0;

  // Se pregunta con el mismo tipo de permiso con el que se envió.
  const iuws = envio.via === 'entidad' ? clienteIuws().iuws : (await iuwsService.clienteProductor(nifTitular))?.iuws;
  if (!iuws) {
    throw new AppError('Tu conexión con la Junta ha caducado. Vuelve a conectar para ver la respuesta.', 409, 'IUWS_CONEXION_CADUCADA');
  }
  const estado = await iuws.comprobarEstado(envio.id_peticion);
  if (estado.estado === 'pendiente') return;

  const { data, error } = await supabase
    .from('cue_envio_partes')
    .select('orden, cue_partes!inner(id, seccion, id_ajena, borrar)')
    .eq('envio_id', envio.id)
    .order('orden');
  if (error) throw error;
  const enviadas = (data ?? []) as unknown as Array<{ cue_partes: { id: string; seccion: CueSeccion; id_ajena: number | string; borrar: boolean } }>;
  const resultados = resultadosDeEnvio(
    estado,
    enviadas.map((e) => ({ seccion: e.cue_partes.seccion, idAjena: Number(e.cue_partes.id_ajena) })),
  );

  let idCuaderno: number | null = null;
  for (const { cue_partes: p } of enviadas) {
    const r = resultados.get(Number(p.id_ajena));
    if (!r) continue;
    idCuaderno ??= r.idCuaderno;
    const { error: e1 } = await supabase
      .from('cue_partes')
      .update({
        estado: estadoTrasResultado(p.borrar, r.estado),
        motivo_rechazo:
          r.estado === 'rechazada'
            ? r.errores.length
              ? r.errores.map((e) => explicarError(e.codigo, e.texto)).join('\n')
              : 'La Junta la ha rechazado sin dar el motivo.'
            : null,
      })
      .eq('id', p.id);
    if (e1) throw e1;
  }
  if (idCuaderno !== null) {
    const { error: e2 } = await supabase.from('explotaciones').update({ id_cuaderno: idCuaderno }).eq('id', explotacionId).is('id_cuaderno', null);
    if (e2) throw e2;
  }
  const codigo = RESULTADOS_VALIDOS.has(estado.codigoResultado) ? estado.codigoResultado : 'FALLO';
  // Solo el detalle: los cuadernos devueltos repiten datos personales del titular.
  const { error: e3 } = await supabase.from('cue_envios').update({ codigo_resultado: codigo, respuesta: { detalle: estado.detalle } }).eq('id', envio.id);
  if (e3) throw e3;
}

async function verEnvios(explotacionId: string, userId: string, comprobar: boolean): Promise<EnviosExplotacionCue> {
  const { puedeEnviar, row } = await explotacionesService.assertMiembro(explotacionId, userId);
  const supabase = getSupabaseServiceClient();
  const leerEnvios = async (): Promise<EnvioFila[]> => {
    const { data, error } = await supabase
      .from('cue_envios')
      .select('id, id_peticion, enviado_at, codigo_resultado, comprobado_at, via')
      .eq('explotacion_id', explotacionId)
      .order('enviado_at', { ascending: false })
      .limit(20);
    if (error) throw error;
    return (data ?? []) as EnvioFila[];
  };

  let envios = await leerEnvios();
  if (comprobar && envios.some((e) => !e.codigo_resultado)) {
    for (const e of envios.filter((x) => !x.codigo_resultado)) await comprobarEnvio(e, explotacionId, (row as { id_titular: string }).id_titular);
    envios = await leerEnvios();
  }

  const anotaciones = new Map<string, number>();
  if (envios.length) {
    const { data, error } = await supabase.from('cue_envio_partes').select('envio_id').in('envio_id', envios.map((e) => e.id));
    if (error) throw error;
    for (const r of (data ?? []) as Array<{ envio_id: string }>) anotaciones.set(r.envio_id, (anotaciones.get(r.envio_id) ?? 0) + 1);
  }

  const actividades = await idsDeActividades(explotacionId);
  const partes = await partesDeExplotacion(explotacionId, actividades.map((a) => a.id));
  const resumen = await resumenDe(explotacionId);
  const rechazadas = partes.filter((p) => p.estado === 'rechazada');
  const fincaDe = new Map<string, string>();
  const conActividad = [...new Set(rechazadas.map((p) => p.actividad_id).filter((id): id is string => id !== null))];
  if (conActividad.length) {
    const { data, error } = await supabase.from('actividades').select('id, parcelas!inner(finca_id)').in('id', conActividad.slice(0, TROZO_IN));
    if (error) throw error;
    for (const a of (data ?? []) as unknown as Array<{ id: string; parcelas: { finca_id: string } }>) fincaDe.set(a.id, a.parcelas.finca_id);
  }
  return {
    resumen,
    puedeEnviar,
    pendientesDeBorrar: partes.filter((p) => p.actividad_id === null && p.borrar && p.estado !== 'borrada').length,
    recordatorio: new Date().getUTCDate() >= 20 && resumen.pendientes > 0,
    envios: envios.map((e) => ({
      id: e.id,
      enviadoAt: e.enviado_at,
      codigoResultado: e.codigo_resultado,
      anotaciones: anotaciones.get(e.id) ?? 0,
      via: e.via === 'productor' ? 'productor' : 'entidad',
    })),
    rechazos: rechazadas.map((p) => ({
      parteId: p.id,
      actividadId: p.actividad_id,
      fincaId: p.actividad_id ? (fincaDe.get(p.actividad_id) ?? null) : null,
      idAjena: Number(p.id_ajena),
      motivo: p.motivo_rechazo ?? 'La Junta no ha dado el motivo.',
    })),
  };
}
