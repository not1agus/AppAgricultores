/**
 * Tratamientos del formulario antiguo (`actividades.fitosanitario`) → datos de la
 * sección TratamFito. Copia lo que tiene equivalente; lo que era texto libre sin
 * código queda en `pendientes`, con el texto original y una sugerencia del catálogo,
 * para que el agricultor elija. No modifica el tratamiento antiguo.
 */
import { type Fitosanitario, type FitosanitarioDosisUnit, fitosanitarioSchema } from '../actividades/actividades.types';
import type { Aplicador, EquipoAplicador, ProductoFito } from './cue.bloques.types';
import type { TratamFitoDatos } from './cue.secciones/tratamFito.types';

export type CatalogosMigracion = Record<
  'plaga' | 'enfermedad' | 'mala_hierba' | 'regulador' | 'justificacion' | 'eficacia',
  { codigo: number; descripcion: string }[]
>;

export interface Pendiente {
  campo: 'problematica' | 'justificaciones' | 'eficacia' | 'numRegistro' | 'unidad' | 'aplicador';
  /** Lo que había escrito en el tratamiento antiguo. */
  textoOriginal: string | null;
  sugerencia?: { catalogo: string; codigo: number; descripcion: string };
}

export interface Migracion {
  datos: TratamFitoDatos;
  estadoFenologico: number | null;
  pendientes: Pendiente[];
}

const normal = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Primer código cuyo nombre contiene el texto (o al revés), buscando en los catálogos dados por orden. */
function sugerir(texto: string | null | undefined, catalogos: CatalogosMigracion, nombres: (keyof CatalogosMigracion)[]) {
  if (!texto || !texto.trim()) return undefined;
  const t = normal(texto);
  for (const catalogo of nombres) {
    const item = catalogos[catalogo].find((i) => {
      const d = normal(i.descripcion);
      return d.includes(t) || (d.length > 3 && t.includes(d.split(',')[0]!.trim()));
    });
    if (item) return { catalogo, codigo: item.codigo, descripcion: item.descripcion };
  }
  return undefined;
}

const PROBLEMATICA_CAMPO = {
  enfermedad: 'enfermedades',
  plaga: 'plagas',
  mala_hierba: 'malasHierbas',
  regulador: 'reguladores',
} as const;

export function migrarFitosanitario(antiguo: Fitosanitario, catalogos: CatalogosMigracion): Migracion {
  const datos: TratamFitoDatos = {};
  const pendientes: Pendiente[] = [];

  // Problemática
  if (antiguo.siexProblematica?.length) {
    const p: NonNullable<TratamFitoDatos['problematica']> = {};
    for (const { tipo, codigo } of antiguo.siexProblematica) {
      const campo = PROBLEMATICA_CAMPO[tipo];
      p[campo] = [...(p[campo] ?? []), codigo];
    }
    datos.problematica = p;
  } else {
    pendientes.push({
      campo: 'problematica',
      textoOriginal: antiguo.plagaObjetivo ?? null,
      sugerencia: sugerir(antiguo.plagaObjetivo, catalogos, ['plaga', 'enfermedad', 'mala_hierba', 'regulador']),
    });
  }

  // Justificación
  if (antiguo.siexJustificacion?.length) datos.justificaciones = [...antiguo.siexJustificacion];
  else pendientes.push({ campo: 'justificaciones', textoOriginal: antiguo.justificacion ?? null, sugerencia: sugerir(antiguo.justificacion, catalogos, ['justificacion']) });

  // Eficacia
  if (antiguo.siexEficacia) datos.eficacia = antiguo.siexEficacia;
  else pendientes.push({ campo: 'eficacia', textoOriginal: antiguo.eficacia ?? null, sugerencia: sugerir(antiguo.eficacia, catalogos, ['eficacia']) });

  // Producto: cantidad total si la hay; si no, la dosis (nunca las dos).
  const registro = antiguo.numeroRegistro?.trim();
  const producto: ProductoFito = {
    tipoProducto: antiguo.siexTipoProducto ?? 1,
    ...(registro && registro.length <= 10 ? { numRegistro: registro } : {}),
    // El cuaderno admite 2 decimales en la cantidad y 3 en la dosis.
    ...(antiguo.cantidadProducto
      ? { cantidad: Math.round(antiguo.cantidadProducto * 100) / 100 }
      : { dosis: Math.round(antiguo.dosis * 1000) / 1000 }),
    unidad: antiguo.siexUnidad ?? 0,
    nombreComercial: antiguo.productoComercial,
    plazoSeguridadDias: antiguo.plazoSeguridadDias,
  };
  if (registro && registro.length > 10) pendientes.push({ campo: 'numRegistro', textoOriginal: registro });
  if (!antiguo.siexUnidad) {
    const unidadTexto = antiguo.cantidadProducto ? (antiguo.cantidadUnidad ?? null) : antiguo.dosisUnidad;
    pendientes.push({ campo: 'unidad', textoOriginal: unidadTexto });
  }
  datos.productos = [producto];

  // Aplicador: ROPO y uno solo de ROMA o descripción del equipo.
  // Lo que no cabe en el campo oficial no se corta en silencio: queda pendiente.
  const ropo = antiguo.operadorRopo?.trim() ?? '';
  if (ropo && ropo.length <= 14) {
    const equipo: EquipoAplicador = { aplicacionManual: false };
    const roma = antiguo.equipoRoma?.trim() ?? '';
    const descripcion = antiguo.equipoDescripcion?.trim() ?? '';
    if (roma && roma.length <= 12) equipo.numRoma = roma;
    else if (descripcion && descripcion.length <= 50) equipo.idEquipoAplicador = descripcion;
    const aplicador: Aplicador = { numRopo: ropo, equipo };
    datos.aplicadores = [aplicador];
  } else {
    pendientes.push({ campo: 'aplicador', textoOriginal: ropo || (antiguo.operadorNombre ?? null) });
  }

  // Asesor
  if (antiguo.asesorRopo?.trim() && antiguo.asesorRopo.trim().length <= 14) {
    datos.asesor = {
      numRopo: antiguo.asesorRopo.trim(),
      ...(antiguo.asesorFechaValidacion ? { fecha: antiguo.asesorFechaValidacion } : {}),
    };
  }

  return { datos, estadoFenologico: antiguo.siexEstadoFenologico ?? null, pendientes };
}

// ---------------------------------------------------------------------------
// Al revés: formulario nuevo (TratamFito) → tratamiento antiguo
// ---------------------------------------------------------------------------

/** Nombre de un código de catálogo (undefined si no está). */
export type NombreCatalogo = (catalogo: string, codigo: number) => string | undefined;

/** Unidad del catálogo → unidad de dosis del formato antiguo, con el factor para pasarla. */
const UNIDAD_ANTIGUA: Record<string, [FitosanitarioDosisUnit, number]> = {
  'kg/ha': ['kg/ha', 1],
  'L/ha': ['L/ha', 1],
  '%': ['%', 1],
  'g/ha': ['kg/ha', 0.001],
  'g/hL': ['kg/hL', 0.001],
  'cc/hL': ['L/hL', 0.001],
};

const TIPOS_PROBLEMATICA = [
  ['plagas', 'plaga'],
  ['enfermedades', 'enfermedad'],
  ['malasHierbas', 'mala_hierba'],
  ['reguladores', 'regulador'],
] as const;

/**
 * El tratamiento en el formato antiguo, sacado del formulario nuevo, para lo que todavía
 * lo lee (exportación del cuaderno en PDF/Excel y aviso del plazo de seguridad). Usa el
 * primer producto. null si falta algo que el formato antiguo exige: producto con dosis en
 * una unidad que tenga, plazo de seguridad o alguna plaga/enfermedad.
 */
export function fitosanitarioDesdeTratamFito(
  datos: TratamFitoDatos,
  nombre: NombreCatalogo,
  estadoFenologico: number | null,
): Fitosanitario | null {
  const p = datos.productos?.[0];
  // Todas las unidades de UNIDAD_ANTIGUA son por superficie o volumen de caldo: una
  // "cantidad" en ellas (0,5 L/ha) es en realidad la dosis.
  const valor = p?.dosis ?? p?.cantidad;
  if (!p || valor === undefined || p.plazoSeguridadDias === undefined) return null;
  const unidad = UNIDAD_ANTIGUA[nombre('unidad', p.unidad) ?? ''];
  if (!unidad) return null;

  const siexProblematica = TIPOS_PROBLEMATICA.flatMap(([campo, tipo]) =>
    (datos.problematica?.[campo] ?? []).map((codigo) => ({ tipo, codigo })),
  );
  if (siexProblematica.length === 0) return null;
  const nombres = (lista: { tipo: string; codigo: number }[]) =>
    lista.map((x) => nombre(x.tipo, x.codigo) ?? String(x.codigo)).join(', ');

  const justificaciones = datos.justificaciones ?? [];
  const aplicador = datos.aplicadores?.[0];
  const candidato: Fitosanitario = {
    productoComercial: p.nombreComercial ?? (p.numRegistro ? `Nº de registro ${p.numRegistro}` : nombre('tipo_producto', p.tipoProducto) ?? 'Producto'),
    numeroRegistro: p.numRegistro ?? 'Sin registro',
    dosis: Math.round(valor * unidad[1] * 1e6) / 1e6,
    dosisUnidad: unidad[0],
    plagaObjetivo: nombres(siexProblematica).slice(0, 200),
    plazoSeguridadDias: p.plazoSeguridadDias,
    ...(justificaciones.length ? { justificacion: nombres(justificaciones.map((codigo) => ({ tipo: 'justificacion', codigo }))).slice(0, 500) } : {}),
    ...(datos.eficacia !== undefined ? { eficacia: nombre('eficacia', datos.eficacia) ?? String(datos.eficacia) } : {}),
    ...(aplicador ? { operadorRopo: aplicador.numRopo } : {}),
    ...(aplicador?.equipo.idEquipoAplicador ? { equipoDescripcion: aplicador.equipo.idEquipoAplicador } : {}),
    ...(aplicador?.equipo.numRoma ? { equipoRoma: aplicador.equipo.numRoma } : {}),
    ...(datos.asesor ? { asesorRopo: datos.asesor.numRopo } : {}),
    ...(datos.asesor?.fecha ? { asesorFechaValidacion: datos.asesor.fecha } : {}),
    siexProblematica,
    ...(justificaciones.length ? { siexJustificacion: justificaciones } : {}),
    siexTipoProducto: p.tipoProducto,
    siexUnidad: p.unidad,
    ...(datos.eficacia !== undefined ? { siexEficacia: datos.eficacia } : {}),
    ...(estadoFenologico !== null ? { siexEstadoFenologico: estadoFenologico } : {}),
  };
  const r = fitosanitarioSchema.safeParse(candidato);
  return r.success ? r.data : null;
}
