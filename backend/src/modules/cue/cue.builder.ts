/**
 * Datos de la app → JSON del cuaderno que se envía a la Junta.
 *
 * Una actividad de la app puede ir sobre DGC de cultivos o variedades distintas; el
 * cuaderno exige que todas las DGC de una anotación sean del mismo producto y variedad
 * (R-*-DGCs), así que se parte en una "parte" por cultivo:variedad. Cada parte tiene su
 * IdAjena, estable entre ediciones (tabla cue_partes).
 */
import { construirCosecha, dgcCosechaOficial } from './cue.secciones/cosecha.builder';
import type { DgcCosecha } from './cue.secciones/cosecha.types';
import { construirTratamFito, dgcTratamFitoOficial } from './cue.secciones/tratamFito.builder';
import type { DgcTratamFito } from './cue.secciones/tratamFito.types';
import { construirVenta } from './cue.secciones/venta.builder';
import {
  fechaCue,
  type CuadernoCue,
  type CuadernoItem,
  type CueSeccion,
  DGCS_POR_SECCION,
  SECCIONES_DATOS_EXPLOTACION,
} from './cue.types';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface DgcDeActividad {
  dgcId: string;
  codigoDgc: string | null;
  codigoDgcAjena: string | null;
  codigoCultivo: string | null;
  /** Producto y variedad SIEX de la DGC; null si no se conocen. */
  cultivo: number | null;
  variedad: number | null;
  superficieHa: number | null;
  /** Datos propios de esta DGC en la sección (EstadoFenologico, Cubiertas…). */
  datos: Record<string, unknown>;
}

export interface ActividadCue {
  id: string;
  seccion: CueSeccion;
  /** ISO AAAA-MM-DD. */
  fechaInicio: string;
  fechaFin: string;
  dgcs: DgcDeActividad[];
  /** `actividades.datos_cue`: los campos de la sección. */
  datos: Record<string, unknown>;
}

export interface ParteCue {
  seccion: CueSeccion;
  /** `<cultivo>:<variedad>`, o '' si la sección no lleva DGC. */
  claveCultivo: string;
  dgcs: DgcDeActividad[];
}

export interface ParteGuardada {
  id: string;
  actividadId: string;
  seccion: CueSeccion;
  claveCultivo: string;
  idAjena: number;
  borrar: boolean;
}

export interface ParteConDatos extends ParteCue {
  idAjena: number;
  borrar: boolean;
  actividad: ActividadCue;
}

export interface ExplotacionCue {
  caExplotacion: string;
  idTitular: string;
  codigoRea: string;
  unidadGestora: string;
  codigoSiex: string | null;
  idCuaderno: number | null;
  /** Medidas preventivas/culturales de la campaña (DatosExplotacion.MedidaPreventivaCultural). */
  medidasPreventivas?: number[];
}

// ---------------------------------------------------------------------------
// Partir por cultivo y variedad
// ---------------------------------------------------------------------------

const claveDe = (d: DgcDeActividad) => `${d.cultivo ?? '?'}:${d.variedad ?? '?'}`;

export function partirPorCultivo(actividad: ActividadCue): ParteCue[] {
  if (DGCS_POR_SECCION[actividad.seccion] === 'ninguna' || actividad.dgcs.length === 0) {
    return [{ seccion: actividad.seccion, claveCultivo: '', dgcs: actividad.dgcs }];
  }
  const grupos = new Map<string, DgcDeActividad[]>();
  for (const d of actividad.dgcs) grupos.set(claveDe(d), [...(grupos.get(claveDe(d)) ?? []), d]);
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([claveCultivo, dgcs]) => ({ seccion: actividad.seccion, claveCultivo, dgcs }));
}

// ---------------------------------------------------------------------------
// IdAjena estables
// ---------------------------------------------------------------------------

/** Acceso a cue_partes. `crear` asigna el siguiente IdAjena de la secuencia. */
export interface RepoPartes {
  listar(actividadId: string): Promise<ParteGuardada[]>;
  crear(actividadId: string, seccion: CueSeccion, claveCultivo: string): Promise<ParteGuardada>;
  marcarBorrar(id: string, borrar: boolean): Promise<void>;
}

/**
 * Reutiliza las partes existentes por clave de cultivo, crea las nuevas y marca para
 * borrar las que ya no están. Idempotente: con las mismas partes no crea nada.
 * Devuelve todas las partes de la actividad (también las que se van a borrar).
 */
export async function asignarPartes(repo: RepoPartes, actividadId: string, partes: ParteCue[]): Promise<ParteGuardada[]> {
  const existentes = await repo.listar(actividadId);
  const claves = new Set(partes.map((p) => `${p.seccion}|${p.claveCultivo}`));
  const resultado: ParteGuardada[] = [];
  for (const p of partes) {
    const ya = existentes.find((e) => e.seccion === p.seccion && e.claveCultivo === p.claveCultivo);
    if (ya) {
      if (ya.borrar) await repo.marcarBorrar(ya.id, false);
      resultado.push({ ...ya, borrar: false });
    } else {
      resultado.push(await repo.crear(actividadId, p.seccion, p.claveCultivo));
    }
  }
  for (const e of existentes) {
    if (claves.has(`${e.seccion}|${e.claveCultivo}`)) continue;
    if (!e.borrar) await repo.marcarBorrar(e.id, true);
    resultado.push({ ...e, borrar: true });
  }
  return resultado;
}

// ---------------------------------------------------------------------------
// JSON del cuaderno
// ---------------------------------------------------------------------------

/**
 * Número que se escribe tal cual en el JSON (CodigoDGC y compañía son number(16) y
 * pueden superar el entero seguro de JavaScript): nunca pasa por `Number()`.
 */
export class NumeroLiteral {
  constructor(readonly texto: string) {
    if (!/^-?\d{1,16}$/.test(texto)) throw new Error(`Código numérico no válido: ${texto}`);
  }
  toJSON(): string {
    return `${MARCA}${this.texto}${MARCA}`;
  }
}
const MARCA = '\u0000NUM\u0000';

const serializar = (valor: unknown): string =>
  JSON.stringify(valor).replace(/"\\u0000NUM\\u0000(-?\d{1,16})\\u0000NUM\\u0000"/g, '$1');

/** JSON del cuaderno con los NumeroLiteral escritos como números. */
export function serializarCuaderno(cuaderno: CuadernoCue): string {
  return serializar(cuaderno);
}

/** JSON de un elemento de sección (lo que se guarda como "último enviado"). */
export function serializarElemento(elemento: unknown): string {
  return serializar(elemento);
}

/**
 * JSON del cuaderno de la explotación con elementos ya serializados, cada uno en su
 * sección y en orden. Así un `Borrar` reenvía lo guardado sin volver a construirlo.
 */
export function serializarConElementos(explotacion: ExplotacionCue, elementos: Array<{ seccion: CueSeccion; texto: string }>): string {
  const cuaderno = construirCuaderno(explotacion, []);
  const item = cuaderno.CUADERNO[0]!;
  const textos: string[] = [];
  for (const { seccion, texto } of elementos) {
    const destino = esDatosExplotacion(seccion) ? 'DatosExplotacion' : 'ActividadesExplotacion';
    const bloque = (item[destino] ?? {}) as Record<string, unknown[]>;
    bloque[seccion] = [...(bloque[seccion] ?? []), `${MARCA_CRUDO}${textos.length}${MARCA_CRUDO}`];
    item[destino] = bloque as CuadernoItem[typeof destino];
    textos.push(texto);
  }
  return serializar(cuaderno).replace(/"\\u0000RAW\\u0000(\d+)\\u0000RAW\\u0000"/g, (_m, i: string) => textos[Number(i)]!);
}
const MARCA_CRUDO = '\u0000RAW\u0000';

/** Copia del cuaderno con los NumeroLiteral como `number`, para validarlo (no para enviarlo). */
export function paraValidar(cuaderno: CuadernoCue): unknown {
  return JSON.parse(JSON.stringify(cuaderno), (_k, v: unknown) =>
    typeof v === 'string' && v.startsWith(MARCA) ? Number(v.slice(MARCA.length, -MARCA.length)) : v,
  );
}

/** Campo IdAjena de cada sección (EstructuraCuadernoWS). */
export const ID_AJENA: Partial<Record<CueSeccion, string>> = {
  Analitica: 'IdAjenaAna',
  ComercializacionVD: 'IdAjenaVenta',
  Cosecha: 'IdAjenaCosecha',
  DatosCubierta: 'IdAjenaCubierta',
  EnergiaUtilizada: 'IdAjenaEnergia',
  Fertilizacion: 'IdAjenaFerti',
  LaboresCulturales: 'IdAjenaLabor',
  Pastoreo: 'IdAjenaPastoreo',
  PlanAbonado: 'IdAjenaPlan',
  Riego: 'IdAjenaRiego',
  SiembraPlantacion: 'IdAjenaSiembraPlant',
  TratamFito: 'IdAjenaTratamFito',
  TratamientosEdifInstalaciones: 'IdAjenaTratamEdif',
  TratamientosPostCosecha: 'IdAjenaTratamPostco',
  UsoSemillaTratada: 'IdAjenaSemillaTrat',
};

/** Secciones con FechaInicio/FechaFin en su primer nivel. */
const CON_FECHAS = new Set<CueSeccion>([
  'AltaDGC',
  'CambioCultivoDGC',
  'ComercializacionVD',
  'Cosecha',
  'EnergiaUtilizada',
  'Fertilizacion',
  'LaboresCulturales',
  'Pastoreo',
  'Riego',
  'SiembraPlantacion',
  'TratamFito',
]);

export { fechaCue };

const literal = (v: string | null) => (v === null ? undefined : new NumeroLiteral(v));

/** Datos propios de cada DGC en una sección (nombres internos → oficiales). */
const DATOS_DGC: Partial<Record<CueSeccion, (datos: Record<string, unknown>) => Record<string, unknown>>> = {
  TratamFito: (d) => dgcTratamFitoOficial(d as DgcTratamFito),
  Cosecha: (d) => dgcCosechaOficial(d as DgcCosecha),
};

/** Secciones cuyas DGC solo llevan el código (ni cultivo ni superficie). */
const SOLO_CODIGO_DGC = new Set<CueSeccion>(['ComercializacionVD']);

/** Bloque DGCs común: código (o ajena), cultivo, superficie y los datos propios de cada DGC. */
export function bloqueDgcs(parte: ParteCue): Record<string, unknown>[] {
  const propios = DATOS_DGC[parte.seccion];
  const soloCodigo = SOLO_CODIGO_DGC.has(parte.seccion);
  return parte.dgcs.map((d) =>
    quitarVacios({
      CodigoDGC: literal(d.codigoDgc),
      CodigoDGCAjena: d.codigoDgc ? undefined : literal(d.codigoDgcAjena),
      CodigoCultivo: soloCodigo ? undefined : literal(d.codigoCultivo),
      Superficie: soloCodigo ? undefined : (d.superficieHa ?? undefined),
      ...(propios ? propios(d.datos) : d.datos),
    }),
  );
}

function quitarVacios(o: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}

/** Campos propios de cada sección; se registran en su fase. */
export type BuilderSeccion = (parte: ParteConDatos) => Record<string, unknown>;
export const BUILDERS: Partial<Record<CueSeccion, BuilderSeccion>> = {
  TratamFito: construirTratamFito,
  Cosecha: construirCosecha,
  ComercializacionVD: construirVenta,
};

/** Un elemento de sección: IdAjena, fechas, DGC, los campos de la sección y Borrar. */
function elementoDeParte(parte: ParteConDatos): Record<string, unknown> {
  const s = parte.seccion;
  const id = ID_AJENA[s];
  const base: Record<string, unknown> = {};
  if (id) base[id] = parte.idAjena;
  if (CON_FECHAS.has(s)) {
    base.FechaInicio = fechaCue(parte.actividad.fechaInicio);
    base.FechaFin = fechaCue(parte.actividad.fechaFin);
  }
  if (DGCS_POR_SECCION[s] !== 'ninguna' && parte.dgcs.length > 0) base.DGCs = bloqueDgcs(parte);
  const propios = BUILDERS[s]?.(parte) ?? {};
  return { ...base, ...propios, ...(parte.borrar ? { Borrar: true } : {}) };
}

const esDatosExplotacion = (s: CueSeccion) => (SECCIONES_DATOS_EXPLOTACION as readonly string[]).includes(s);

/** El cuaderno de una explotación con las partes dadas, listo para validar y serializar. */
export function construirCuaderno(explotacion: ExplotacionCue, partes: ParteConDatos[]): CuadernoCue {
  const item: CuadernoItem = {
    ...(explotacion.codigoSiex ? { CodigoSIEX: explotacion.codigoSiex } : {}),
    CAExplotacion: explotacion.caExplotacion,
    IdTitular: explotacion.idTitular,
    ...(explotacion.idCuaderno !== null ? { IdCuaderno: explotacion.idCuaderno } : {}),
    UnidadGestora: explotacion.unidadGestora,
    CodigoRea: explotacion.codigoRea,
  };
  const datos: Record<string, unknown[]> = {};
  const actividades: Record<string, unknown[]> = {};
  if (explotacion.medidasPreventivas?.length) {
    datos.MedidaPreventivaCultural = explotacion.medidasPreventivas.map((IdMedidaPreventCultural) => ({ IdMedidaPreventCultural }));
  }
  for (const p of partes) {
    const destino = esDatosExplotacion(p.seccion) ? datos : actividades;
    destino[p.seccion] = [...(destino[p.seccion] ?? []), elementoDeParte(p)];
  }
  if (Object.keys(datos).length) item.DatosExplotacion = datos;
  if (Object.keys(actividades).length) item.ActividadesExplotacion = actividades;
  return { CUADERNO: [item] };
}
