/**
 * Carga de los catálogos oficiales desde los Excel que exporta SgaCex
 * ("Catálogos Auxiliares" → enlace Excel). Integración y producción usan los mismos.
 *
 * Uso (escribe en la base de datos de SUPABASE_URL; pedir OK antes):
 *   npx tsx src/modules/catalogos/catalogos.carga.ts <carpeta con los .xlsx> <versión, p. ej. 2026-12-08>
 *   (opcional) tercer argumento: carpeta con los CSV del portal SIEX del FEGA (PLAGAS.csv…),
 *   descargados de https://www3.sede.fega.gob.es/bdcsixpor/descarga-csv/<TABLA>/csv
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { CATALOGOS_CUE, type FilaCatalogo, collectPages, planificarCarga } from './catalogos.types';

// ---------------------------------------------------------------------------
// Lector mínimo de xlsx (un zip con XML), sin dependencias nuevas
// ---------------------------------------------------------------------------

function entradasZip(zip: Buffer): Map<string, Buffer> {
  let fin = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error('El fichero no es un Excel (.xlsx) válido.');
  const total = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const entradas = new Map<string, Buffer>();
  for (let n = 0; n < total; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error('Excel dañado (directorio del zip).');
    const metodo = zip.readUInt16LE(p + 10);
    const tamComprimido = zip.readUInt32LE(p + 20);
    const largoNombre = zip.readUInt16LE(p + 28);
    const largoExtra = zip.readUInt16LE(p + 30);
    const largoComentario = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const nombre = zip.toString('utf8', p + 46, p + 46 + largoNombre);
    const inicio = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const datos = zip.subarray(inicio, inicio + tamComprimido);
    entradas.set(nombre, metodo === 8 ? zlib.inflateRawSync(datos) : Buffer.from(datos));
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return entradas;
}

const decodificar = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');

const columna = (ref: string) => {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)![0]) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
};

/** Primera hoja del Excel como filas de texto (las celdas vacías, ''). */
export function leerXlsx(contenido: Buffer): string[][] {
  const zip = entradasZip(contenido);
  const ss = [...(zip.get('xl/sharedStrings.xml')?.toString('utf8') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    decodificar([...m[1]!.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')),
  );
  const hoja = [...zip.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!hoja) throw new Error('El Excel no tiene hojas.');
  const xml = zip.get(hoja)!.toString('utf8');
  const filas: string[][] = [];
  for (const fila of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const celdas: string[] = [];
    for (const c of fila[1]!.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tipo = (c[2]!.match(/t="(\w+)"/) ?? [])[1];
      const dentro = c[3] ?? '';
      const v = (dentro.match(/<v>([\s\S]*?)<\/v>/) ?? [])[1];
      let texto = '';
      if (tipo === 's' && v !== undefined) texto = ss[Number(v)] ?? '';
      else if (tipo === 'inlineStr') texto = decodificar((dentro.match(/<t[^>]*>([\s\S]*?)<\/t>/) ?? [])[1] ?? '');
      else if (v !== undefined) texto = decodificar(v);
      celdas[columna(c[1]!)] = texto;
    }
    filas.push(Array.from(celdas, (x) => x ?? ''));
  }
  return filas;
}

// ---------------------------------------------------------------------------
// Tabla → filas de catálogo
// ---------------------------------------------------------------------------

const COLUMNAS_DESCRIPCION = ['Descripción', 'Categoría', 'Nombre comercial', 'Producto cultivado'];

/** Interpreta la tabla de SgaCex: Código, una columna de descripción, extras y Fecha de baja. */
export function tablaACatalogo(tabla: string[][]): FilaCatalogo[] {
  const [cabecera = [], ...filas] = tabla;
  const nombres = cabecera.map((c) => c.trim());
  const iCodigo = nombres.indexOf('Código');
  if (iCodigo < 0) throw new Error('El Excel no tiene la columna Código.');
  const iDescripcion = nombres.findIndex((c) => COLUMNAS_DESCRIPCION.includes(c));
  if (iDescripcion < 0) throw new Error('El Excel no tiene una columna de descripción.');
  const iBaja = nombres.indexOf('Fecha de baja');
  return filas
    .filter((f) => (f[iCodigo] ?? '').trim() !== '')
    .map((f) => {
      const codigo = Math.trunc(Number((f[iCodigo] ?? '').trim()));
      if (!Number.isFinite(codigo)) throw new Error(`Código no numérico: «${f[iCodigo]}».`);
      const extra: Record<string, string> = {};
      nombres.forEach((n, i) => {
        if (i === iCodigo || i === iDescripcion || i === iBaja || !n) return;
        const v = (f[i] ?? '').trim();
        if (v) extra[n] = v;
      });
      return {
        codigo,
        descripcion: (f[iDescripcion] ?? '').trim(),
        vigente: iBaja < 0 || (f[iBaja] ?? '').trim() === '',
        extra,
      };
    });
}

const PROBLEMATICAS: Record<string, 'enfermedad' | 'plaga' | 'mala_hierba' | 'regulador'> = {
  'Artrópodos y gasterópodos': 'plaga',
  Enfermedades: 'enfermedad',
  'Malas Hierbas': 'mala_hierba',
  'Reguladores del crecimiento, rodenticidas y otros': 'regulador',
};

/** Reparte el Excel "Problemática y funciones fitosanitarias" en sus cuatro catálogos. */
export function separarProblematica(filas: FilaCatalogo[]): Record<'enfermedad' | 'plaga' | 'mala_hierba' | 'regulador', FilaCatalogo[]> {
  const r = { enfermedad: [] as FilaCatalogo[], plaga: [] as FilaCatalogo[], mala_hierba: [] as FilaCatalogo[], regulador: [] as FilaCatalogo[] };
  for (const f of filas) {
    const { 'Problemática fitosanitaria': problematica = '', ...extra } = f.extra;
    const destino = PROBLEMATICAS[problematica];
    if (!destino) throw new Error(`Problemática desconocida en el catálogo: «${problematica}».`);
    r[destino].push({ ...f, extra });
  }
  return r;
}

/** Excel exportado de SgaCex (nombre del fichero) → catálogo interno. */
export const ARCHIVOS_SGACEX: Record<string, string> = {
  'excelProblemasFito.xlsx': 'problematica',
  'justificaActuacion.xlsx': 'justificacion',
  'tipoProductoFito.xlsx': 'tipo_producto',
  'ProductosFito.xlsx': 'producto_fito',
  'UnidadesMedida.xlsx': 'unidad',
  'eficaciaTratamientosFito.xlsx': 'eficacia',
  'estadoFenologico.xlsx': 'estado_fenologico',
  'excelTAltNoQuimicas.xlsx': 'tipo_medida_fito',
  'excelCumplimientoGIP.xlsx': 'medida_preventiva',
  'TiposTratamientosSemillas.xlsx': 'tratamiento_semilla',
  'excelProdVegetales.xlsx': 'producto_vegetal',
  'excelDestCosecha.xlsx': 'finalidad_cosecha',
  'excelDestRestVeg.xlsx': 'destino_resto_vegetal',
  'TipoEnergia.xlsx': 'tipo_energia',
  'excelOrigenAgua.xlsx': 'origen_agua',
  'buenasPracticas.xlsx': 'buenas_practicas_fertilizantes',
  'materialFerti.xlsx': 'material_fertilizante',
  'TratamEstiercol.xlsx': 'tratamiento_estiercol',
  'metodosFerti.xlsx': 'metodo_fertilizacion',
  'tiposFerti.xlsx': 'tipo_fertilizacion',
  'Macronutrientes.xlsx': 'macronutriente',
  'Micronutrientes.xlsx': 'micronutriente',
  'MetalesPesados.xlsx': 'metal_pesado',
  'excelTipoAnalisis.xlsx': 'tipo_analisis',
  'excelSustActivasAnalisis.xlsx': 'sustancia_analisis',
  'materialAnalizado.xlsx': 'material_analizado',
  'excelMicroOrganismos.xlsx': 'microorganismo',
  'excelActCoberSuelo.xlsx': 'actividad_cubierta',
  'OtrasLaborCult.xlsx': 'tipo_labor',
  'EspeciesAnimales.xlsx': 'especie',
  'DetActAgraria.xlsx': 'detalle_actividad_agraria',
  'TipoMatVegetal.xlsx': 'tipo_material_vegetal',
  'DetTipoMatVegetal.xlsx': 'detalle_material_vegetal',
  'excelCateProd.xlsx': 'categoria_produccion',
  'excelEstadosTratamientos.xlsx': 'estado_tratamiento',
  'excelProductosExentos.xlsx': 'producto_exento',
};

const SOLO_CIFRAS = /^\d+$/;

/**
 * Una fila por código. SgaCex repite códigos legítimamente: un producto fitosanitario
 * con varios nombres comerciales (mismo registro) o un cultivo exento en secano y en
 * regadío. Se queda un nombre (mejor uno que no sean solo cifras), los demás van a
 * `Otros nombres`, y los extras distintos se juntan separados por comas.
 */
export function unirRepetidos(filas: FilaCatalogo[]): FilaCatalogo[] {
  const grupos = new Map<number, FilaCatalogo[]>();
  for (const f of filas) grupos.set(f.codigo, [...(grupos.get(f.codigo) ?? []), f]);
  return [...grupos.values()].map((grupo) => {
    if (grupo.length === 1) return grupo[0]!;
    const nombres = [...new Set(grupo.map((f) => f.descripcion).filter(Boolean))];
    const principal = nombres.find((n) => !SOLO_CIFRAS.test(n)) ?? nombres[0] ?? '';
    const extra: Record<string, string> = {};
    for (const f of grupo) {
      for (const [k, v] of Object.entries(f.extra)) {
        const valores = extra[k] ? extra[k]!.split(', ') : [];
        if (!valores.includes(v)) extra[k] = [...valores, v].join(', ');
      }
    }
    const otros = nombres.filter((n) => n !== principal);
    if (otros.length) extra['Otros nombres'] = otros.join(', ');
    return { codigo: grupo[0]!.codigo, descripcion: principal, vigente: grupo.some((f) => f.vigente), extra };
  });
}

/**
 * CSV del portal público SIEX del FEGA (`/bdcsixpor/descarga-csv/<TABLA>/csv`):
 * campos separados por ";", entre comillas (con "" dentro), y en Latin-1.
 */
export function leerCsvFega(buf: Buffer): string[][] {
  const texto = buf.toString('latin1');
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  const cerrarFila = () => {
    fila.push(campo);
    campo = '';
    if (fila.some((c) => c !== '')) filas.push(fila);
    fila = [];
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else if (c !== '\r') campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ';') {
      fila.push(campo);
      campo = '';
    } else if (c === '\n') cerrarFila();
    else if (c !== '\r') campo += c;
  }
  if (campo !== '' || fila.length) cerrarFila();
  return filas;
}

/**
 * Tabla del FEGA → catálogo. El código que acepta la Junta es el "Código SIEX"; el
 * "Código" jerárquico (6.2.4.23.1), el nombre científico y el EPPO van en `extra`.
 */
export function tablaFegaACatalogo(tabla: string[][]): FilaCatalogo[] {
  const [cabecera = [], ...filas] = tabla;
  const nombres = cabecera.map((c) => c.trim());
  const i = (n: string) => nombres.indexOf(n);
  const iSiex = i('Código SIEX');
  const iCategoria = i('Categoría');
  if (iSiex < 0 || iCategoria < 0) throw new Error('El CSV del FEGA no tiene las columnas Código SIEX y Categoría.');
  const iJerarquico = i('Código');
  const iCientifico = nombres.findIndex((n) => n.startsWith('Nombre científico'));
  const iEppo = i('EPPO cd');
  const iBaja = i('Fecha de baja');
  return filas
    .filter((f) => (f[iSiex] ?? '').trim() !== '')
    .map((f) => {
      const codigo = Number((f[iSiex] ?? '').trim());
      if (!Number.isInteger(codigo)) throw new Error(`Código SIEX no numérico: «${f[iSiex]}».`);
      const extra: Record<string, string> = {};
      const poner = (clave: string, idx: number) => {
        const v = idx >= 0 ? (f[idx] ?? '').trim() : '';
        if (v) extra[clave] = v;
      };
      poner('Código', iJerarquico);
      poner('Nombre científico', iCientifico);
      poner('EPPO', iEppo);
      return {
        codigo,
        descripcion: (f[iCategoria] ?? '').trim(),
        vigente: iBaja < 0 || (f[iBaja] ?? '').trim() === '',
        extra,
      };
    });
}

/**
 * CSV del portal SIEX del FEGA (nombre del fichero) → catálogo interno. Sustituyen a
 * la problemática de SgaCex: SgaCex numera las cuatro clases en una sola lista, y la
 * Junta valida contra el "Código SIEX" de cada catálogo (comprobado con un envío real).
 */
export const ARCHIVOS_FEGA: Record<string, string> = {
  'PLAGAS.csv': 'plaga',
  'ENFERMEDADES.csv': 'enfermedad',
  'MALAS_HIERBAS.csv': 'mala_hierba',
  'REGULADORES_CRECIMIENTO.csv': 'regulador',
};

/** Lee los CSV del FEGA que haya en la carpeta. */
export function leerCarpetaFega(dir: string): Map<string, FilaCatalogo[]> {
  const resultado = new Map<string, FilaCatalogo[]>();
  for (const [fichero, catalogo] of Object.entries(ARCHIVOS_FEGA)) {
    const ruta = path.join(dir, fichero);
    if (fs.existsSync(ruta)) resultado.set(catalogo, unirRepetidos(tablaFegaACatalogo(leerCsvFega(fs.readFileSync(ruta)))));
  }
  return resultado;
}

/** Lee una carpeta de Excel de SgaCex y devuelve las filas de cada catálogo. */
export function leerCarpeta(dir: string): Map<string, FilaCatalogo[]> {
  const resultado = new Map<string, FilaCatalogo[]>();
  for (const [fichero, catalogo] of Object.entries(ARCHIVOS_SGACEX)) {
    const ruta = path.join(dir, fichero);
    if (!fs.existsSync(ruta)) continue;
    const filas = unirRepetidos(tablaACatalogo(leerXlsx(fs.readFileSync(ruta))));
    if (catalogo === 'problematica') {
      for (const [nombre, f] of Object.entries(separarProblematica(filas))) resultado.set(nombre, f);
    } else {
      resultado.set(catalogo, filas);
    }
  }
  return resultado;
}

const LOTE = 500;

/** Guarda cada catálogo con su versión: añade y actualiza, y marca no vigente lo retirado. */
async function cargarEnBaseDeDatos(dir: string, version: string, dirFega?: string): Promise<void> {
  const { getSupabaseServiceClient } = await import('../../config');
  const supabase = getSupabaseServiceClient();
  const conocidos = new Set(CATALOGOS_CUE.map((c) => c.nombre));
  const catalogos = leerCarpeta(dir);
  // Los del FEGA sustituyen a los de SgaCex con el mismo nombre.
  const fega = dirFega ? leerCarpetaFega(dirFega) : new Map<string, FilaCatalogo[]>();
  for (const [catalogo, filas] of fega) catalogos.set(catalogo, filas);
  for (const [catalogo, filas] of catalogos) {
    if (!conocidos.has(catalogo)) throw new Error(`Catálogo no declarado en CATALOGOS_CUE: ${catalogo}`);
    // Por páginas: Supabase corta en 1000 filas y hay catálogos más grandes (productos).
    const existentes = await collectPages(async (from, to) => {
      const { data, error } = await supabase
        .from('siex_catalogos')
        .select('codigo, descripcion, extra')
        .eq('catalogo', catalogo)
        .order('codigo')
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { codigo: number; descripcion: string; extra: Record<string, string> | null }[];
    }, 1000);
    const plan = planificarCarga(filas, existentes);
    for (let i = 0; i < plan.length; i += LOTE) {
      const fuente = fega.has(catalogo) ? 'Portal SIEX del FEGA' : 'SgaCex Catálogos Auxiliares';
      const lote = plan.slice(i, i + LOTE).map((f) => ({ catalogo, ...f, fuente, version }));
      const { error: e } = await supabase.from('siex_catalogos').upsert(lote, { onConflict: 'catalogo,codigo' });
      if (e) throw e;
    }
    const { error: ev } = await supabase.from('siex_catalogos_versiones').upsert({ catalogo, version }, { onConflict: 'catalogo,version' });
    if (ev) throw ev;
    console.log(`${catalogo}: ${filas.length} códigos (${plan.length - filas.length} retirados)`);
  }
}

if (require.main === module) {
  const [dir, version, dirFega] = process.argv.slice(2);
  if (!dir || !version) {
    console.error('Uso: npx tsx src/modules/catalogos/catalogos.carga.ts <carpeta SgaCex> <versión> [carpeta CSV del FEGA]');
    process.exit(1);
  }
  cargarEnBaseDeDatos(dir, version, dirFega).catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
