import { env, getSupabaseServiceClient } from '../../config';
import { NotFoundError } from '../../common/errors';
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
} from './cue.builder';
import { type EstadoCue, avisosDeCatalogo, calcularEstado, hashDe, referenciasDeCatalogo } from './cue.estado';
import { type Aviso, type CueSeccion, SECCION_POR_TIPO, SECCIONES_DATOS_EXPLOTACION, type TipoActividadCue } from './cue.types';
import { validarCuaderno } from './cue.validator';
import { type CatalogosMigracion, type Migracion, migrarFitosanitario } from './cue.migracion-fito';
import type { Fitosanitario } from '../actividades/actividades.types';
import { collectPages } from '../catalogos/catalogos.types';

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
  actividad_id: string;
  seccion: CueSeccion;
  clave_cultivo: string;
  id_ajena: number | string;
  borrar: boolean;
  estado: EstadoCue;
  ultimo_hash: string | null;
}

const aParte = (r: ParteRow): ParteGuardada & { estado: EstadoCue; ultimoHash: string | null } => ({
  id: r.id,
  actividadId: r.actividad_id,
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

async function explotacionCue(explotacionId: string, anio?: number): Promise<ExplotacionCue> {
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
    unidadGestora: (data.unidad_gestora as string | null) ?? env.CUE_UNIDAD_GESTORA_CIF ?? (data.id_titular as string),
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
    if (!leida.actividad) return { estado: 'no_aplica', partes: [], avisos: [] };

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
        estado: 'incompleta',
        avisos: [aviso],
        partes: guardadas.map((g) => ({ id: g.id, idAjena: g.idAjena, claveCultivo: g.claveCultivo, estado: 'incompleta', avisos: [] })),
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
      const propios = avisos.filter((a) => a.ruta === prefijo || a.ruta.startsWith(`${prefijo}.`) || a.ruta.startsWith(`${prefijo}[`));
      const deCabecera = avisos.filter((a) => !a.ruta.includes('Explotacion.'));
      const elemento = (cuaderno.CUADERNO[0]![bloque(p.seccion)] as Record<string, unknown[]>)[p.seccion]![i];
      const guardada = conEstado.get(guardadas.find((g) => g.idAjena === p.idAjena)!.id)!;
      const estado = calcularEstado(guardada, hashDe(elemento), [...propios, ...deCabecera]);
      if (estado !== guardada.estado) {
        const { error } = await supabase.from('cue_partes').update({ estado }).eq('id', guardada.id);
        if (error) throw error;
      }
      resultado.push({ id: guardada.id, idAjena: p.idAjena, claveCultivo: p.claveCultivo, estado, avisos: [...propios, ...deCabecera] });
    }
    return { estado: peor(resultado.filter((r) => r.estado !== 'borrada').map((r) => r.estado)), partes: resultado, avisos: [] };
  },

  /**
   * Propuesta de datos del cuaderno a partir del tratamiento antiguo (formulario
   * fitosanitario). null si la actividad ya tiene datos del cuaderno o no es un tratamiento.
   */
  async propuestaDesdeFitosanitario(actividadId: string, userId: string): Promise<Migracion | null> {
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
  },

  /** Cuántas partes hay en cada estado en la explotación y el plazo del mes. */
  async resumenExplotacion(explotacionId: string, userId: string): Promise<ResumenExplotacionCue> {
    await explotacionesService.assertMiembro(explotacionId, userId);
    const { data, error } = await getSupabaseServiceClient()
      .from('cue_partes')
      .select('estado, actividades!inner(explotacion_id)')
      .eq('actividades.explotacion_id', explotacionId);
    if (error) throw error;
    const porEstado: Partial<Record<EstadoCue, number>> = {};
    for (const r of (data ?? []) as { estado: EstadoCue }[]) porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;
    return { porEstado, pendientes: (porEstado.lista ?? 0) + (porEstado.incompleta ?? 0), plazo: finDeMes() };
  },
};
