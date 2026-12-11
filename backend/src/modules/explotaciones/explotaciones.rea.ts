/**
 * Lectura de la respuesta de `exportarREA` del IUWS y enlace de sus DGC con las
 * parcelas de la app.
 *
 * La respuesta real de integración (09/12/2026) y el ejemplo del Anexo VI usan
 * nombres distintos para lo mismo (`codigoREA` / `Codigo_Rea`, `cultivos` /
 * `Cultivos`…): se buscan sin distinguir mayúsculas y con sus alias.
 *
 * De los datos personales (titular, gerente, cotitulares, representante) solo se
 * lee el NIF del titular, para comprobar que coincide con la explotación.
 */
import type { GeoJsonGeometry } from '../sigpac/sigpac.types';

export interface ReaCultivo {
  /** `identificadorCultivo` del REA: el `CodigoCultivo` del cuaderno. Texto (number(16)). */
  codigoCultivo: string | null;
  cultivo: number;
  variedad: number | null;
  sistemaExplotacion: 'S' | 'R' | null;
  /** aaaa-mm-dd */
  fechaInicio: string | null;
  fechaFin: string | null;
}

export interface RefRecinto {
  provincia: number;
  municipio: number;
  agregado: number;
  zona: number;
  poligono: number;
  parcela: number;
  recinto: number;
}

export interface ReaDgc extends RefRecinto {
  /** Posición de la DGC dentro de su recinto (1, 2…). */
  orden: number;
  codigoDgc: string;
  /** En hectáreas, con dos decimales; null si no viene o es 0. */
  superficieHa: number | null;
  geometria: GeoJsonGeometry | null;
  cultivos: ReaCultivo[];
}

export interface ReaExplotacion {
  codigoRea: string;
  caExplotacion: string | null;
  idTitular: string | null;
  dgcs: ReaDgc[];
}

type Objeto = Record<string, unknown>;

const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Valor del primer nombre que exista en `o`, sin distinguir mayúsculas. */
function campo(o: unknown, ...nombres: string[]): unknown {
  if (!esObjeto(o)) return undefined;
  const claves = new Map(Object.keys(o).map((k) => [k.toLowerCase(), k]));
  for (const n of nombres) {
    const k = claves.get(n.toLowerCase());
    if (k !== undefined && o[k] !== null && o[k] !== undefined) return o[k];
  }
  return undefined;
}

const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : esObjeto(v) ? [v] : []);

function entero(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\s*-?\d+\s*$/.test(v) ? Number(v) : NaN;
  return Number.isSafeInteger(n) ? n : null;
}

function texto(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

/** Código number(16): texto tal cual (llega como texto desde el cliente IUWS). */
function codigo(v: unknown): string | null {
  const t = typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : typeof v === 'string' ? v.trim() : '';
  return /^-?\d{1,16}$/.test(t) ? t : null;
}

/** dd/mm/aaaa → aaaa-mm-dd */
function fecha(v: unknown): string | null {
  const m = typeof v === 'string' ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.trim()) : null;
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function superficie(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n >= 1_000_000) return null;
  const redondeada = Math.round(n * 100) / 100;
  return redondeada > 0 ? redondeada : null;
}

function leerCultivo(c: unknown): ReaCultivo | null {
  const cultivo = entero(campo(c, 'cultivo', 'producto'));
  if (cultivo === null || cultivo < 0) return null;
  const variedad = entero(campo(c, 'variedad'));
  const sistema = texto(campo(c, 'sistemaExplotacion'))?.toUpperCase();
  return {
    codigoCultivo: codigo(campo(c, 'identificadorCultivo', 'codigoCultivo')),
    cultivo,
    variedad: variedad !== null && variedad >= 0 ? variedad : null,
    sistemaExplotacion: sistema === 'S' || sistema === 'R' ? sistema : null,
    fechaInicio: fecha(campo(c, 'fechaInicio', 'fechaInicioCultivo')),
    fechaFin: fecha(campo(c, 'fechaBaja', 'fechaFin', 'fechaFinCultivo')),
  };
}

function leerRef(d: unknown): RefRecinto | null {
  const n = (...nombres: string[]) => entero(campo(d, ...nombres));
  const ref = {
    provincia: n('provincia'),
    municipio: n('municipio'),
    agregado: n('agregado') ?? 0,
    zona: n('zona') ?? 0,
    poligono: n('poligono'),
    parcela: n('parcela'),
    recinto: n('recinto'),
  };
  if (ref.provincia === null || ref.municipio === null || ref.poligono === null || ref.parcela === null || ref.recinto === null) {
    return null;
  }
  return ref as RefRecinto;
}

const RADIO_TIERRA_M = 6378137;

/** Área de un anillo en m² sobre la esfera (lon/lat en grados). Con signo según el sentido. */
function areaAnillo(anillo: number[][]): number {
  let suma = 0;
  for (let i = 0; i + 1 < anillo.length; i++) {
    const [lon1, lat1] = anillo[i]!;
    const [lon2, lat2] = anillo[i + 1]!;
    const rad = Math.PI / 180;
    suma += (lon2! - lon1!) * rad * (2 + Math.sin(lat1! * rad) + Math.sin(lat2! * rad));
  }
  return (suma * RADIO_TIERRA_M * RADIO_TIERRA_M) / 2;
}

/** Hectáreas que mide un dibujo (Polygon o MultiPolygon, con huecos). */
export function superficieDibujoHa(geo: GeoJsonGeometry | null): number | null {
  if (!geo) return null;
  const poligonos = geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates;
  let m2 = 0;
  for (const [exterior, ...huecos] of poligonos) {
    if (!exterior) continue;
    m2 += Math.abs(areaAnillo(exterior)) - huecos.reduce((s, h) => s + Math.abs(areaAnillo(h)), 0);
  }
  return m2 > 0 ? m2 / 10_000 : null;
}

/**
 * La Junta rechaza una superficie mayor que la declarada en SIGPAC (Anexo VI, error 10). Si la
 * del REA pasa de lo que mide el dibujo del recinto, el dato no cuadra: se usa la del dibujo con
 * un 1 % de margen, porque el cálculo sobre la esfera puede dar algo más que el de SIGPAC.
 */
function superficieQueCabe(rea: number | null, geometria: GeoJsonGeometry | null): number | null {
  const dibujo = superficieDibujoHa(geometria);
  if (rea === null || dibujo === null || rea <= dibujo) return rea;
  const conMargen = Math.floor(dibujo * 0.99 * 100) / 100;
  return conMargen > 0 ? conMargen : rea;
}

function leerDgc(d: unknown): Omit<ReaDgc, 'orden'> | null {
  const ref = leerRef(d);
  const codigoDgc = codigo(campo(d, 'codigoDGC', 'codigo_DGC'));
  if (!ref || !codigoDgc) return null;
  const generales = campo(d, 'datosGeneralesDGC');
  const wkt = campo(generales, 'WKT') ?? campo(d, 'WKT');
  const geometria = typeof wkt === 'string' ? wktAGeoJson(wkt) : null;
  const superficieRea = superficie(campo(generales, 'superficieDGC', 'Superficie_DGC') ?? campo(d, 'superficieDGC', 'Superficie_DGC'));
  return {
    ...ref,
    codigoDgc,
    superficieHa: superficieQueCabe(superficieRea, geometria),
    geometria,
    cultivos: lista(campo(d, 'cultivos')).map(leerCultivo).filter((c): c is ReaCultivo => c !== null),
  };
}

/** Las explotaciones de una respuesta de `exportarREA`. Lo que no se entiende se descarta. */
export function leerRea(respuesta: unknown): ReaExplotacion[] {
  const raiz = campo(campo(campo(respuesta, 'resultado'), 'explotacionREA'), 'EXPLOTACION') ?? campo(respuesta, 'EXPLOTACION');
  const resultado: ReaExplotacion[] = [];
  for (const e of lista(raiz)) {
    const codigoRea = texto(campo(e, 'codigoREA', 'Codigo_Rea'))?.toUpperCase();
    if (!codigoRea) continue;
    const ca = texto(campo(e, 'coauExplotacion', 'CA_Explotacion'));
    const porRecinto = new Map<string, number>();
    const dgcs = lista(campo(e, 'DGC'))
      .map(leerDgc)
      .filter((d): d is Omit<ReaDgc, 'orden'> => d !== null)
      .map((d) => {
        const clave = claveRecinto(d);
        const orden = (porRecinto.get(clave) ?? 0) + 1;
        porRecinto.set(clave, orden);
        return { ...d, orden };
      });
    resultado.push({
      codigoRea,
      caExplotacion: ca && /^\d{1,2}$/.test(ca) ? ca.padStart(2, '0') : null,
      idTitular: texto(campo(campo(e, 'titular'), 'idTitular'))?.toUpperCase() ?? null,
      dgcs,
    });
  }
  return resultado;
}

type RefFlexible = Partial<Record<keyof RefRecinto, string | number | undefined>>;

const num = (v: string | number | undefined): number => (v === undefined || v === '' ? 0 : Number(v));

/** Referencia del recinto sin ceros a la izquierda. Sin recinto: la parcela SIGPAC entera. */
export function claveRecinto(r: RefFlexible): string {
  const base = [r.provincia, r.municipio, r.agregado, r.zona, r.poligono, r.parcela].map(num).join('-');
  return r.recinto === undefined || r.recinto === '' ? base : `${base}-${num(r.recinto)}`;
}

export interface ParcelaParaEnlazar {
  id: string;
  sigpacRef: RefFlexible | null;
}

export interface EnlaceRea {
  enlazadas: Array<{ parcelaId: string; dgc: ReaDgc }>;
  sinParcela: ReaDgc[];
  /** Ids de las parcelas a las que no les toca ninguna DGC. */
  parcelasSinDgc: string[];
}

/**
 * Enlaza cada DGC con la parcela de su recinto (misma referencia SIGPAC). Una parcela
 * guardada sin recinto es la parcela SIGPAC entera y recoge todos sus recintos.
 */
export function enlazarDgcs(parcelas: ParcelaParaEnlazar[], dgcs: ReaDgc[]): EnlaceRea {
  const porRecinto = new Map<string, string>();
  const porParcela = new Map<string, string>();
  for (const p of parcelas) {
    if (!p.sigpacRef) continue;
    const clave = claveRecinto(p.sigpacRef);
    const mapa = p.sigpacRef.recinto === undefined || p.sigpacRef.recinto === '' ? porParcela : porRecinto;
    if (!mapa.has(clave)) mapa.set(clave, p.id);
  }
  const enlazadas: EnlaceRea['enlazadas'] = [];
  const sinParcela: ReaDgc[] = [];
  for (const dgc of dgcs) {
    const { recinto: _r, ...sinRecinto } = dgc;
    const parcelaId = porRecinto.get(claveRecinto(dgc)) ?? porParcela.get(claveRecinto(sinRecinto));
    if (parcelaId) enlazadas.push({ parcelaId, dgc });
    else sinParcela.push(dgc);
  }
  const conDgc = new Set(enlazadas.map((e) => e.parcelaId));
  return { enlazadas, sinParcela, parcelasSinDgc: parcelas.map((p) => p.id).filter((id) => !conDgc.has(id)) };
}

function anillos(cuerpo: string): number[][][] | null {
  const partes = cuerpo.match(/\(([^()]*)\)/g);
  if (!partes) return null;
  const resultado: number[][][] = [];
  for (const parte of partes) {
    const puntos = parte
      .slice(1, -1)
      .split(',')
      .map((p) => p.trim().split(/\s+/).map(Number));
    if (puntos.length < 4 || puntos.some((p) => p.length < 2 || p.some((n) => !Number.isFinite(n)))) return null;
    resultado.push(puntos.map((p) => [p[0]!, p[1]!]));
  }
  return resultado;
}

/** WKT (POLYGON o MULTIPOLYGON, longitud y latitud) → GeoJSON; null si no se entiende. */
export function wktAGeoJson(wkt: string): GeoJsonGeometry | null {
  const m = /^\s*(MULTIPOLYGON|POLYGON)\s*\((.*)\)\s*$/is.exec(wkt);
  if (!m) return null;
  const tipo = m[1]!.toUpperCase();
  const cuerpo = m[2]!;
  if (tipo === 'POLYGON') {
    const coordinates = anillos(cuerpo);
    return coordinates ? { type: 'Polygon', coordinates } : null;
  }
  const poligonos = cuerpo.match(/\((\s*\([^()]*\)\s*,?\s*)+\)/g);
  if (!poligonos) return null;
  const coordinates: number[][][][] = [];
  for (const p of poligonos) {
    const a = anillos(p.slice(1, -1));
    if (!a) return null;
    coordinates.push(a);
  }
  return { type: 'MultiPolygon', coordinates };
}

/** Lo mínimo de una fila de `dgcs` para decidir qué cambiar. */
export interface DgcExistente {
  id: string;
  parcela_id: string;
  orden: number;
  codigo_dgc: string | null;
  codigo_cultivo: string | null;
  origen: string;
  fecha_fin: string | null;
}

export interface FilaDgcRea {
  parcela_id: string;
  orden: number;
  codigo_dgc: string;
  codigo_cultivo: string | null;
  cultivo: number | null;
  variedad: number | null;
  sistema_explotacion: 'S' | 'R' | null;
  superficie_ha: number | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  origen: 'rea';
}

export interface PlanDgcs {
  insertar: FilaDgcRea[];
  actualizar: Array<{ id: string; cambios: Omit<FilaDgcRea, 'orden'> }>;
  /** DGC traídas antes del REA que ya no vienen. Solo se avisa: pueden estar en anotaciones. */
  yaNoEstan: DgcExistente[];
}

/**
 * Qué DGC crear y cuáles actualizar. Una fila por DGC y cultivo. Se reconoce una DGC
 * ya guardada por su código DGC y de cultivo (o solo el DGC, si se copió sin cultivo):
 * así conserva su id y las anotaciones que la usan, y sincronizar dos veces no duplica.
 */
export function planificarDgcs(enlazadas: EnlaceRea['enlazadas'], existentes: DgcExistente[]): PlanDgcs {
  const libres = [...existentes];
  const ordenMax = new Map<string, number>();
  for (const e of existentes) ordenMax.set(e.parcela_id, Math.max(ordenMax.get(e.parcela_id) ?? 0, e.orden));
  const plan: PlanDgcs = { insertar: [], actualizar: [], yaNoEstan: [] };
  const vistos = new Set<string>();

  for (const { parcelaId, dgc } of enlazadas) {
    vistos.add(dgc.codigoDgc);
    const cultivos: Array<ReaCultivo | null> = dgc.cultivos.length ? dgc.cultivos : [null];
    for (const c of cultivos) {
      const fila: Omit<FilaDgcRea, 'orden'> = {
        parcela_id: parcelaId,
        codigo_dgc: dgc.codigoDgc,
        codigo_cultivo: c?.codigoCultivo ?? null,
        cultivo: c?.cultivo ?? null,
        variedad: c?.variedad ?? null,
        sistema_explotacion: c?.sistemaExplotacion ?? null,
        superficie_ha: dgc.superficieHa,
        fecha_inicio: c?.fechaInicio ?? null,
        fecha_fin: c?.fechaFin ?? null,
        origen: 'rea',
      };
      const exacta = libres.findIndex((e) => e.codigo_dgc === fila.codigo_dgc && e.codigo_cultivo === fila.codigo_cultivo);
      const i = exacta >= 0 ? exacta : libres.findIndex((e) => e.codigo_dgc === fila.codigo_dgc && e.codigo_cultivo === null);
      if (i >= 0) {
        plan.actualizar.push({ id: libres[i]!.id, cambios: fila });
        libres.splice(i, 1);
      } else {
        const orden = (ordenMax.get(parcelaId) ?? 0) + 1;
        ordenMax.set(parcelaId, orden);
        plan.insertar.push({ ...fila, orden });
      }
    }
  }
  plan.yaNoEstan = libres.filter((e) => e.origen === 'rea' && e.fecha_fin === null && !vistos.has(e.codigo_dgc ?? ''));
  return plan;
}

export interface ParcelaDesdeRea {
  name: string;
  area_ha: number | null;
  sigpac_ref: Record<keyof RefRecinto, string>;
  geometry: GeoJsonGeometry | null;
}

/** Una parcela por recinto del REA, con su referencia, la superficie de sus DGC y su dibujo. */
export function parcelasDesdeRecintos(dgcs: ReaDgc[]): ParcelaDesdeRea[] {
  const grupos = new Map<string, ReaDgc[]>();
  for (const d of dgcs) grupos.set(claveRecinto(d), [...(grupos.get(claveRecinto(d)) ?? []), d]);
  return [...grupos.values()].map((g) => {
    const d = g[0]!;
    const superficies = g.map((x) => x.superficieHa).filter((s): s is number => s !== null);
    const poligonos = g.flatMap((x) =>
      x.geometria?.type === 'Polygon' ? [x.geometria.coordinates] : x.geometria?.type === 'MultiPolygon' ? x.geometria.coordinates : [],
    );
    return {
      name: `Pol. ${d.poligono} · Parc. ${d.parcela} · Rec. ${d.recinto}`,
      area_ha: superficies.length ? Math.round(superficies.reduce((a, b) => a + b, 0) * 100) / 100 : null,
      sigpac_ref: {
        provincia: String(d.provincia),
        municipio: String(d.municipio),
        agregado: String(d.agregado),
        zona: String(d.zona),
        poligono: String(d.poligono),
        parcela: String(d.parcela),
        recinto: String(d.recinto),
      },
      geometry:
        g.length === 1 ? d.geometria : poligonos.length ? { type: 'MultiPolygon', coordinates: poligonos } : null,
    };
  });
}
