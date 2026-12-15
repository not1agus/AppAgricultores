/**
 * Esquema de los datos guardados de cada sección (actividades.datos_cue) y de los
 * datos propios de cada DGC (actividad_dgcs.datos). Las secciones sin formulario aún
 * solo aceptan un objeto vacío; se añaden en su fase.
 */
import { z, type ZodIssue, type ZodTypeAny } from 'zod';
import { type CueSeccion, etiqueta, SECCION_POR_TIPO, type TipoActividadCue } from '../cue.types';
import { cosechaDatosSchema, dgcCosechaSchema } from './cosecha.types';
import { dgcTratamFitoSchema, tratamFitoDatosSchema } from './tratamFito.types';
import { ventaDatosSchema } from './venta.types';

const vacio = z.object({}).strict();

export const DATOS_POR_SECCION: Partial<Record<CueSeccion, { datos: ZodTypeAny; dgc: ZodTypeAny }>> = {
  TratamFito: { datos: tratamFitoDatosSchema, dgc: dgcTratamFitoSchema },
  Cosecha: { datos: cosechaDatosSchema, dgc: dgcCosechaSchema },
  ComercializacionVD: { datos: ventaDatosSchema, dgc: vacio },
};

type Resultado = { ok: true; datos: Record<string, unknown> } | { ok: false; mensaje: string };

function validar(esquema: ZodTypeAny | null, datos: unknown): Resultado {
  if (!esquema) return { ok: false, mensaje: 'Esta actividad no va al cuaderno: no lleva datos del cuaderno.' };
  const r = esquema.safeParse(datos);
  if (r.success) return { ok: true, datos: r.data as Record<string, unknown> };
  return { ok: false, mensaje: mensajeZod(r.error.issues[0]!) };
}

/** Nombre interno (camelCase) → como lo verá el usuario. */
const NOMBRES: Record<string, string> = {
  observaciones: 'Observaciones',
  horaTratamiento: 'Hora del tratamiento',
  fechaSeca: 'Fecha de seca',
  fechaFin: 'Fecha de fin',
  problematica: 'Problemática',
  justificaciones: 'Justificación',
  otrasActuaciones: 'Otras actuaciones',
  productos: 'Productos',
  aplicadores: 'Aplicadores',
  asesor: 'Asesor',
  eficacia: 'Eficacia',
  numRopo: 'Nº ROPO',
  numRegistro: 'Número de registro',
  numRoma: 'Nº ROMA',
  numReganip: 'Nº REGANIP',
  idEquipoAplicador: 'Descripción del equipo',
  dosis: 'Dosis',
  cantidad: 'Cantidad',
  unidad: 'Unidad',
  tipoProducto: 'Tipo de producto',
  materiasActivas: 'Materia activa',
  estadoFenologico: 'Estado fenológico',
  cosechaSiega: 'Cosecha o siega',
  finalidades: 'Finalidad de la cosecha',
  gestionInsumos: 'Gestión de insumos',
  destinosResto: 'Destino del resto vegetal',
  semillasSiembra: 'Semillas para siembra',
  plantas: 'Plantas o plantones',
  sinCosechado: 'Sin cosechar por razones medioambientales',
  depositadoSuelo: 'Restos segados depositados en el suelo',
  maquinaria: 'Maquinaria',
  tipoMaquinariaUne: 'Tipo de maquinaria',
  potencia: 'Potencia',
  unidadesMedida: 'Unidad de la potencia',
  tipoEnergia: 'Tipo de energía',
  numRepeticiones: 'Número de pasadas',
  duracion: 'Duración',
  productoCosechado: 'Producto cosechado',
  cubiertas: 'Cubiertas',
  productoVegetal: 'Producto vendido',
  tipoVenta: 'Tipo de venta',
  numFactura: 'Nº de factura o albarán',
  numLote: 'Nº de lote',
  numRegDigital: 'Nº de registro digital',
  comprador: 'Comprador',
  nif: 'NIF',
  nombre: 'Nombre',
  primerApellido: 'Primer apellido',
  segundoApellido: 'Segundo apellido',
  razonSocial: 'Razón social',
  direccion: 'Dirección',
  provincia: 'Provincia',
  municipio: 'Municipio',
  cp: 'Código postal',
  pais: 'País',
};

/** Error de zod → frase en español que dice qué campo y qué le pasa. */
export function mensajeZod(i: ZodIssue): string {
  const ultimo = [...i.path].reverse().find((p) => typeof p === 'string') as string | undefined;
  const campo = ultimo ? (NOMBRES[ultimo] ?? etiqueta(ultimo)) : 'Los datos';
  switch (i.code) {
    case 'too_big':
      return i.origin === 'string' ? `${campo}: como máximo ${String(i.maximum)} caracteres.` : `${campo}: el valor es demasiado grande.`;
    case 'too_small':
      return i.origin === 'string' ? `${campo}: está vacío.` : i.origin === 'array' ? `${campo}: indica al menos uno.` : `${campo}: el valor es demasiado pequeño.`;
    case 'invalid_type':
      // zod 4 no guarda el valor recibido en el error; lo dice el mensaje («received undefined»).
      return /received undefined/.test(i.message) ? `Falta ${campo}.` : `${campo}: tipo de dato incorrecto.`;
    case 'unrecognized_keys':
      return `Campo desconocido: ${i.keys.join(', ')}.`;
    case 'invalid_format':
    case 'invalid_value':
    case 'invalid_union':
      return `${campo}: valor no válido.`;
    default:
      // Los refine de los bloques ya llevan su mensaje en español.
      return i.message.match(/[áéíóúñ]|^Indica|^Hay|^En /i) ? i.message : `${campo}: ${i.message}`;
  }
}

const seccion = (tipo: TipoActividadCue) => SECCION_POR_TIPO[tipo];

export const validarDatosCue = (tipo: TipoActividadCue, datos: unknown): Resultado => {
  const s = seccion(tipo);
  return validar(s ? (DATOS_POR_SECCION[s]?.datos ?? vacio) : null, datos);
};

export const validarDatosDgc = (tipo: TipoActividadCue, datos: unknown): Resultado => {
  const s = seccion(tipo);
  return validar(s ? (DATOS_POR_SECCION[s]?.dgc ?? vacio) : null, datos);
};
