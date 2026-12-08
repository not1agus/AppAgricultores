import Ajv, { type ErrorObject } from 'ajv';
import esquemaOficial from './schema/BdcSix-DS-DisenoCUE_3.11.4.schema.json';
import estructuraOficial from './schema/estructura-cuaderno-3.11.4.json';
import { type Aviso, etiqueta } from './cue.types';
import { CONTEXTO_VACIO, type ContextoRegla, aplicarReglas } from './cue.rules';

/** Nodo de `estructura-cuaderno-3.11.4.json` (hoja EstructuraCuadernoWS del Excel). */
interface NodoExcel {
  name: string;
  path: string;
  occ: string;
  type: string;
  group: boolean;
}

const ESTRUCTURA = estructuraOficial as unknown as NodoExcel[];

// ---------------------------------------------------------------------------
// Esquema oficial
// ---------------------------------------------------------------------------

/** El esquema oficial repite `$id` en sus subesquemas y ajv lo rechaza: se quitan los internos. */
function sinIdsInternos(nodo: unknown, esRaiz = true): unknown {
  if (Array.isArray(nodo)) return nodo.map((x) => sinIdsInternos(x, false));
  if (!nodo || typeof nodo !== 'object') return nodo;
  const copia: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(nodo)) {
    if (k === '$id' && !esRaiz) continue;
    copia[k] = sinIdsInternos(v, false);
  }
  return copia;
}

const ESQUEMA = sinIdsInternos(esquemaOficial) as Record<string, unknown>;
const ajv = new Ajv({ allErrors: true, strict: false, validateFormats: false });
const validarConAjv = ajv.compile(ESQUEMA);

interface InfoEsquema {
  requerido: boolean;
  minItems: number;
}

/** Rutas del esquema sin índices (`CUADERNO.ActividadesExplotacion.TratamFito.Eficacia`). */
const RUTAS_ESQUEMA = (() => {
  const mapa = new Map<string, InfoEsquema>();
  const recorrer = (nodo: Record<string, unknown>, prefijo: string) => {
    const n = (nodo.items ?? nodo) as Record<string, unknown>;
    const props = n.properties as Record<string, Record<string, unknown>> | undefined;
    if (!props) return;
    const req = (n.required as string[] | undefined) ?? [];
    for (const [k, v] of Object.entries(props)) {
      const ruta = `${prefijo}.${k}`;
      mapa.set(ruta, { requerido: req.includes(k), minItems: (v.minItems as number | undefined) ?? 0 });
      recorrer(v, ruta);
    }
  };
  recorrer((ESQUEMA.properties as Record<string, Record<string, unknown>>).CUADERNO!, 'CUADERNO');
  return mapa;
})();

const aRuta = (instancePath: string): string =>
  instancePath
    .split('/')
    .filter(Boolean)
    .map((p) => (/^\d+$/.test(p) ? `[${p}]` : `.${p}`))
    .join('')
    .replace(/^\./, '');

const ultimoCampo = (ruta: string): string => (ruta.match(/([A-Za-z][\w]*)(?:\[\d+\])?$/) ?? [])[1] ?? ruta;

function mensajeAjv(e: ErrorObject): { ruta: string; mensaje: string } {
  const ruta = aRuta(e.instancePath);
  const campo = etiqueta(ultimoCampo(ruta));
  const p = e.params as Record<string, unknown>;
  switch (e.keyword) {
    case 'required': {
      const falta = String(p.missingProperty);
      return { ruta: ruta ? `${ruta}.${falta}` : falta, mensaje: `Falta ${etiqueta(falta)}.` };
    }
    case 'type':
      return { ruta, mensaje: `${campo} tiene un valor de tipo incorrecto (se espera ${String(p.type)}).` };
    case 'minLength':
    case 'maxLength': {
      const esquemaCampo = e.parentSchema as { minLength?: number; maxLength?: number } | undefined;
      const exacto = esquemaCampo?.minLength !== undefined && esquemaCampo.minLength === esquemaCampo.maxLength;
      return {
        ruta,
        mensaje: exacto
          ? `${campo} debe tener exactamente ${esquemaCampo!.minLength} caracteres.`
          : `${campo} debe tener ${e.keyword === 'minLength' ? 'al menos' : 'como máximo'} ${String(p.limit)} caracteres.`,
      };
    }
    case 'pattern':
      return { ruta, mensaje: `${campo} no tiene el formato correcto.` };
    case 'minItems':
      return { ruta, mensaje: `Hay que indicar al menos ${String(p.limit)} en ${campo}.` };
    case 'uniqueItems':
      return { ruta, mensaje: `${campo} tiene valores repetidos.` };
    case 'minimum':
    case 'maximum':
      return { ruta, mensaje: `${campo} está fuera del rango permitido (${String(p.comparison)} ${String(p.limit)}).` };
    case 'oneOf': {
      const opciones = ((e.parentSchema as { oneOf?: { required?: string[] }[] } | undefined)?.oneOf ?? [])
        .flatMap((o) => o.required ?? [])
        .map(etiqueta);
      return {
        ruta,
        mensaje: opciones.length
          ? `${campo}: indica exactamente uno de estos datos: ${opciones.join(', ')}.`
          : `${campo}: tiene que cumplir exactamente una de las opciones.`,
      };
    }
    case 'enum':
      return { ruta, mensaje: `${campo} no es uno de los valores permitidos.` };
    default:
      return { ruta, mensaje: `${campo}: ${e.message ?? 'valor no válido'}.` };
  }
}

/** Valida contra el JSON Schema oficial 3.11.4. Todo lo que señala bloquea el envío. */
export function validarEsquema(cuaderno: unknown): Aviso[] {
  if (validarConAjv(cuaderno)) return [];
  return (validarConAjv.errors ?? [])
    // Los "required" de cada rama de un oneOf se resumen en el aviso del propio oneOf.
    .filter((e) => !(e.keyword === 'required' && e.schemaPath.includes('/oneOf/')))
    .map((e) => ({ ...mensajeAjv(e), nivel: 'obligatorio' as const }));
}

// ---------------------------------------------------------------------------
// Nombres y tipos del Excel
// ---------------------------------------------------------------------------

const NODOS = new Map(ESTRUCTURA.map((n) => [n.path, n]));
const HIJOS_EXCEL = (() => {
  const m = new Map<string, NodoExcel[]>();
  for (const n of ESTRUCTURA) {
    const padre = n.path.slice(0, n.path.lastIndexOf('.'));
    if (!n.path.includes('.')) continue;
    m.set(padre, [...(m.get(padre) ?? []), n]);
  }
  return m;
})();

/** Campos cuyo texto tiene longitud fija (el Excel solo da el máximo). */
const LONGITUD_EXACTA: Record<string, number> = { CodigoSIEX: 14, CodigoRea: 14 };

const existe = (ruta: string) => NODOS.has(ruta) || RUTAS_ESQUEMA.has(ruta);
const esObligatorioExcel = (n: NodoExcel) => n.occ === '*' || n.occ === '1' || n.occ.startsWith('1..');
const FECHA = /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;

const cifras = (n: number) => String(Math.trunc(Math.abs(n))).length;
const decimales = (n: number) => (String(n).split('.')[1] ?? '').length;

/** Comprueba un valor suelto contra el tipo del Excel. Devuelve el problema o null. */
function problemaDeTipo(nodo: NodoExcel, valor: unknown): string | null {
  const tipo = nodo.type.replace(/\s+/g, '').toLowerCase();
  const campo = etiqueta(nodo.name);
  const entero = tipo.match(/^number\((\d+)\)$/);
  if (entero) {
    const max = Number(entero[1]);
    if (typeof valor !== 'number' || !Number.isInteger(valor) || cifras(valor) > max) {
      return `${campo} debe ser un número entero de hasta ${max} cifras.`;
    }
    return null;
  }
  const decimal = tipo.match(/^number\((\d+),(\d+)\)$/);
  if (decimal) {
    const [p, s] = [Number(decimal[1]), Number(decimal[2])];
    if (typeof valor !== 'number' || !Number.isFinite(valor) || cifras(valor) > p - s || decimales(valor) > s) {
      return `${campo} debe ser un número con hasta ${p - s} cifras enteras y ${s} decimales (con punto).`;
    }
    return null;
  }
  const texto = tipo.match(/^string\((\d+)\)$/);
  if (texto) {
    const max = Number(texto[1]);
    const exacta = LONGITUD_EXACTA[nodo.name];
    if (typeof valor !== 'string') return `${campo} debe ser un texto.`;
    if (exacta !== undefined && valor.length !== exacta) return `${campo} debe tener exactamente ${exacta} caracteres.`;
    if (valor.length > max) return `${campo} puede tener como máximo ${max} caracteres.`;
    return null;
  }
  if (tipo === 'date') {
    return typeof valor === 'string' && FECHA.test(valor) ? null : `${campo} debe ser una fecha dd/mm/aaaa.`;
  }
  if (tipo === 'boolean') {
    return typeof valor === 'boolean' ? null : `${campo} debe ser sí o no (true o false).`;
  }
  return null;
}

/** Lo obligatorio del Excel que el esquema no exige: aviso `recomendado` (no bloquea). */
function faltantesRecomendados(objeto: Record<string, unknown>, rutaExcel: string, rutaReal: string): Aviso[] {
  const avisos: Aviso[] = [];
  for (const hijo of HIJOS_EXCEL.get(rutaExcel) ?? []) {
    if (!esObligatorioExcel(hijo)) continue;
    const esquema = RUTAS_ESQUEMA.get(hijo.path);
    const valor = objeto[hijo.name];
    const ruta = `${rutaReal}.${hijo.name}`;
    if (valor === undefined) {
      if (esquema?.requerido) continue; // lo señala validarEsquema
      avisos.push({
        ruta,
        nivel: 'recomendado',
        mensaje: `Falta ${etiqueta(hijo.name)} (el descriptor oficial lo pide; no impide el envío).`,
      });
    } else if (Array.isArray(valor) && valor.length === 0 && hijo.occ.startsWith('1..')) {
      if (esquema && esquema.minItems > 0) continue; // lo señala validarEsquema
      avisos.push({ ruta, nivel: 'recomendado', mensaje: `Hay que indicar al menos una en ${etiqueta(hijo.name)}.` });
    }
  }
  return avisos;
}

function recorrer(valor: unknown, rutaExcel: string, rutaReal: string, avisos: Aviso[]): void {
  if (Array.isArray(valor)) {
    valor.forEach((item, i) => recorrer(item, rutaExcel, `${rutaReal}[${i}]`, avisos));
    return;
  }
  const nodo = NODOS.get(rutaExcel);
  if (valor !== null && typeof valor === 'object') {
    const objeto = valor as Record<string, unknown>;
    for (const [k, v] of Object.entries(objeto)) {
      const hijoExcel = `${rutaExcel}.${k}`;
      const hijoReal = `${rutaReal}.${k}`;
      if (!existe(hijoExcel)) {
        avisos.push({ ruta: hijoReal, nivel: 'obligatorio', mensaje: `El campo «${k}» no existe en el cuaderno oficial.` });
        continue;
      }
      recorrer(v, hijoExcel, hijoReal, avisos);
    }
    avisos.push(...faltantesRecomendados(objeto, rutaExcel, rutaReal));
    return;
  }
  if (nodo && !nodo.group) {
    const problema = problemaDeTipo(nodo, valor);
    if (problema) avisos.push({ ruta: rutaReal, nivel: 'obligatorio', mensaje: problema });
  }
}

/**
 * Recorre el cuaderno contra la hoja EstructuraCuadernoWS: nombres que no existen,
 * tipos y longitudes del Excel (más estrictos que el esquema) y lo obligatorio
 * solo en el Excel (como `recomendado`).
 */
export function validarNombresYTipos(cuaderno: unknown): Aviso[] {
  const avisos: Aviso[] = [];
  const c = cuaderno as { CUADERNO?: unknown } | null;
  if (!c || !Array.isArray(c.CUADERNO)) {
    return [{ ruta: 'CUADERNO', nivel: 'obligatorio', mensaje: 'El cuaderno no tiene la lista CUADERNO.' }];
  }
  recorrer(c.CUADERNO, 'CUADERNO', 'CUADERNO', avisos);
  return avisos;
}

/**
 * Validación completa antes del envío: esquema oficial, Excel y reglas entre campos,
 * sin repetir avisos de una ruta que ya señaló la comprobación del Excel.
 * Sin `ctx` no se comprueban las reglas que dependen del cultivo de cada DGC.
 */
export function validarCuaderno(cuaderno: unknown, ctx: ContextoRegla = CONTEXTO_VACIO): Aviso[] {
  const excel = validarNombresYTipos(cuaderno);
  const rutas = new Set(excel.map((a) => a.ruta));
  return [
    ...excel,
    ...validarEsquema(cuaderno).filter((a) => !rutas.has(a.ruta)),
    ...aplicarReglas(cuaderno, ctx),
  ];
}
