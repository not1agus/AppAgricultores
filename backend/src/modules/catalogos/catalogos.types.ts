import { z } from 'zod';

/**
 * Catálogos oficiales SIEX (FEGA, Anexo VII) que pide el bloque TratamFito del
 * servicio IUWS de la Junta. Los valores coinciden con el CHECK de
 * `public.siex_catalogos` (migración 0013).
 */
export const SIEX_CATALOGOS = [
  'enfermedad',
  'plaga',
  'mala_hierba',
  'regulador',
  'justificacion',
  'tipo_producto',
  'unidad',
  'eficacia',
  'estado_fenologico',
] as const;
export type SiexCatalogo = (typeof SIEX_CATALOGOS)[number];

export interface CodigoRef {
  catalogo: SiexCatalogo;
  codigo: number;
}

export interface SiexCatalogoItem {
  codigo: number;
  descripcion: string;
}

export type SiexCatalogos = Record<SiexCatalogo, SiexCatalogoItem[]>;

export interface SiexCatalogosResponse {
  /** Versión de los ficheros cargados; null mientras la tabla esté vacía. */
  version: string | null;
  catalogos: SiexCatalogos;
}

export interface SiexCatalogoRow {
  catalogo: SiexCatalogo;
  codigo: number;
  descripcion: string;
  version: string;
}

export function codigoKey(ref: CodigoRef): string {
  return `${ref.catalogo}:${ref.codigo}`;
}

/** Referencias cuyo código no existe en su catálogo (claves `catalogo:codigo`). */
export function findUnknownCodigos(refs: CodigoRef[], known: Set<string>): CodigoRef[] {
  return refs.filter((r) => !known.has(codigoKey(r)));
}

/** Campos con códigos SIEX de un tratamiento (subconjunto de `Fitosanitario`). */
export interface SiexCodigosFields {
  siexProblematica?: { tipo: 'enfermedad' | 'plaga' | 'mala_hierba' | 'regulador'; codigo: number }[] | null;
  siexJustificacion?: number[] | null;
  siexTipoProducto?: number | null;
  siexUnidad?: number | null;
  siexEficacia?: number | null;
  siexEstadoFenologico?: number | null;
}

/** Todos los códigos SIEX de un tratamiento, cada uno con su catálogo. */
export function siexCodigosOf(f: SiexCodigosFields | null): CodigoRef[] {
  if (!f) return [];
  const refs: CodigoRef[] = (f.siexProblematica ?? []).map((p) => ({
    catalogo: p.tipo,
    codigo: p.codigo,
  }));
  for (const codigo of f.siexJustificacion ?? []) refs.push({ catalogo: 'justificacion', codigo });
  const single: Array<[SiexCatalogo, number | null | undefined]> = [
    ['tipo_producto', f.siexTipoProducto],
    ['unidad', f.siexUnidad],
    ['eficacia', f.siexEficacia],
    ['estado_fenologico', f.siexEstadoFenologico],
  ];
  for (const [catalogo, codigo] of single) {
    if (codigo != null) refs.push({ catalogo, codigo });
  }
  return refs;
}

/**
 * Códigos de `next` que no estaban ya guardados en `prev`. Al editar solo se
 * validan estos: un código guardado que el FEGA retire después no debe
 * impedir editar el resto del tratamiento.
 */
export function onlyNewCodigos(next: CodigoRef[], prev: CodigoRef[]): CodigoRef[] {
  const stored = new Set(prev.map(codigoKey));
  return next.filter((r) => !stored.has(codigoKey(r)));
}

// ---------------------------------------------------------------------------
// Catálogos completos del cuaderno (CUE 3.11.4)
// ---------------------------------------------------------------------------

export interface CatalogoCueDef {
  /** Nombre interno, el valor de `siex_catalogos.catalogo`. */
  nombre: string;
  descripcion: string;
  /** Campos del cuaderno que lo usan (ruta sin `CUADERNO.ActividadesExplotacion.`). */
  campos: string[];
  /** Si aún no hay fichero oficial descargado, por qué. */
  pendiente?: string;
}

const PRODUCTOS_FITO = ['TratamFito', 'TratamientosPostCosecha', 'TratamientosEdifInstalaciones', 'UsoSemillaTratada'];
const CON_JUSTIFICACION = ['TratamFito', 'TratamientosPostCosecha', 'TratamientosEdifInstalaciones'];
const MAQUINARIA = [
  'Cosecha.Maquinaria',
  'SiembraPlantacion.Maquinaria',
  'LaboresCulturales.Maquinaria',
  'TratamFito.IdentificadorAplicador.EquipoAplicador',
  'Fertilizacion.EquipoAplicador',
];
const PENDIENTE_TICKET = 'No aparece en SgaCex: preguntado al FEGA (ticket #1387).';

/**
 * Lista cerrada de catálogos que cita el descriptor 3.11.4, con los campos que los usan.
 * Los cuatro de problemática salen del mismo Excel de SgaCex ("Problemática y funciones
 * fitosanitarias"), separados por su columna de problemática.
 */
export const CATALOGOS_CUE: CatalogoCueDef[] = [
  {
    nombre: 'enfermedad',
    descripcion: 'Enfermedades',
    campos: [...PRODUCTOS_FITO.slice(0, 3)].map((s) => `${s}.ProblematicaFito.Enfermedades.TipoEnfermedad`),
  },
  {
    nombre: 'plaga',
    descripcion: 'Artrópodos y gasterópodos',
    campos: [...PRODUCTOS_FITO.slice(0, 3)].map((s) => `${s}.ProblematicaFito.ArtropodosGasteropodos.TipoPlaga`),
  },
  { nombre: 'mala_hierba', descripcion: 'Malas hierbas', campos: ['TratamFito.ProblematicaFito.MalasHierbas.TipoMalaHierba'] },
  {
    nombre: 'regulador',
    descripcion: 'Reguladores del crecimiento, rodenticidas y otros',
    campos: ['TratamFito.ProblematicaFito.ReguladoresOtros.TipoRegulador', 'TratamientosPostCosecha.ProblematicaFito.ReguladoresOtros.TipoRegulador'],
  },
  { nombre: 'justificacion', descripcion: 'Justificación de la actuación', campos: CON_JUSTIFICACION.map((s) => `${s}.Justificaciones.JustAct`) },
  { nombre: 'tipo_producto', descripcion: 'Tipo de producto fitosanitario', campos: PRODUCTOS_FITO.map((s) => `${s}.ProductosFito.TipoProducto`) },
  { nombre: 'producto_fito', descripcion: 'Productos fitosanitarios registrados', campos: PRODUCTOS_FITO.map((s) => `${s}.ProductosFito.NumRegistro`) },
  {
    nombre: 'unidad',
    descripcion: 'Unidades de medida',
    campos: [
      ...PRODUCTOS_FITO.map((s) => `${s}.ProductosFito.Unidad`),
      'TratamFito.OtrasActuacionesFito.Unidad',
      'EnergiaUtilizada.Unidad',
      'SiembraPlantacion.UnidadDosisSiembra',
      'Fertilizacion.AplicacionMaterialFertilizante.Unidad',
      'Fertilizacion.Fertirrigacion.Unidad',
      'Fertilizacion.Fertirrigacion.UnidadDosisN',
      'Fertilizacion.Fertirrigacion.UnidadDosisP',
      'ComercializacionVD.Unidad',
    ],
  },
  { nombre: 'eficacia', descripcion: 'Eficacia del tratamiento', campos: [...CON_JUSTIFICACION, 'UsoSemillaTratada'].map((s) => `${s}.Eficacia`) },
  { nombre: 'estado_fenologico', descripcion: 'Estado fenológico', campos: ['TratamFito.DGCs.EstadoFenologico'] },
  { nombre: 'tipo_medida_fito', descripcion: 'Tipo de medida fitosanitaria (alternativas no químicas)', campos: ['TratamFito.OtrasActuacionesFito.TipoMedida'] },
  {
    nombre: 'buenas_practicas_fito',
    descripcion: 'Buenas prácticas en otras actuaciones fitosanitarias',
    campos: ['TratamFito.OtrasActuacionesFito.BuenasPracticas'],
    pendiente: 'El Excel "buenasPracticas" de SgaCex es el de fertilizantes; falta el de actuaciones fitosanitarias.',
  },
  { nombre: 'medida_preventiva', descripcion: 'Medidas preventivas/culturales (GIP)', campos: ['MedidaPreventivaCultural.IdMedidaPreventCultural'] },
  { nombre: 'tratamiento_semilla', descripcion: 'Tipos de tratamiento de semilla', campos: ['UsoSemillaTratada.Tratamiento'] },
  {
    nombre: 'producto',
    descripcion: 'Producto (cultivo) SIEX',
    campos: [
      'AltaDGC.Cultivo',
      'CambioCultivoDGC.Cultivo',
      'ActividadAgraria.DGCs.Cultivo',
      'UsoSemillaTratada.Producto',
      'TratamFito.DGCs.HuertaVivero.Producto',
      'PlanAbonado.CultivoPrecedente',
      'EnergiaUtilizada.Cultivo',
    ],
    pendiente: 'No está en Catálogos Auxiliares de SgaCex; los cultivos de cada DGC llegan con exportarREA.',
  },
  {
    nombre: 'variedad',
    descripcion: 'Variedad / especie / tipo',
    campos: ['AltaDGC.Variedad', 'CambioCultivoDGC.Variedad', 'ActividadAgraria.DGCs.Variedad'],
    pendiente: 'No está en Catálogos Auxiliares de SgaCex; las variedades de cada DGC llegan con exportarREA.',
  },
  {
    nombre: 'producto_vegetal',
    descripcion: 'Productos vegetales',
    campos: ['Cosecha.DGCs.ProductoCosechado', 'ComercializacionVD.ProductoVegetal', 'TratamientosPostCosecha.ProductoVegetal'],
  },
  { nombre: 'finalidad_cosecha', descripcion: 'Destino / finalidad de la cosecha', campos: ['Cosecha.FinalidadCosecha.IdFinalidad'] },
  { nombre: 'destino_resto_vegetal', descripcion: 'Destino del resto vegetal', campos: ['Cosecha.DestinoRestoVeg.IdDestinoRest'] },
  {
    nombre: 'tipo_energia',
    descripcion: 'Tipo de energía',
    campos: [...MAQUINARIA.map((m) => `${m}.TipoEnergia`), 'EnergiaUtilizada.TipoEnergia', 'Fertilizacion.Fertirrigacion.TipoEnergia', 'Riego.TipoEnergia'],
  },
  {
    nombre: 'maquinaria_une',
    descripcion: 'Tipo de maquinaria UNE',
    campos: MAQUINARIA.map((m) => `${m}.TipoMaquinariaUNE`),
    pendiente: PENDIENTE_TICKET,
  },
  {
    nombre: 'unidad_maquinaria',
    descripcion: 'Unidades de la potencia de la maquinaria',
    campos: ['Cosecha.Maquinaria.UnidadesMedida', 'SiembraPlantacion.Maquinaria.UnidadesMedida', 'LaboresCulturales.Maquinaria.UnidadesMedida'],
    pendiente: PENDIENTE_TICKET,
  },
  { nombre: 'sistema_riego', descripcion: 'Sistema de riego', campos: ['Riego.SistemaRiego', 'Fertilizacion.Fertirrigacion.SistemaRiego'], pendiente: PENDIENTE_TICKET },
  { nombre: 'unidad_riego', descripcion: 'Unidad de riego', campos: ['Riego.UnidadMedida'], pendiente: PENDIENTE_TICKET },
  { nombre: 'origen_agua', descripcion: 'Procedencia del agua de riego', campos: ['Riego.OrigenAgua.IdOrigenAgua', 'Fertilizacion.Fertirrigacion.OrigenAgua.IdOrigenAgua'] },
  {
    nombre: 'buenas_practicas_riego',
    descripcion: 'Buenas prácticas de riego',
    campos: ['Riego.BuenasPracticasRiego.TipoBPR', 'Fertilizacion.BuenasPracticasRiego.TipoBPR'],
    pendiente: 'No aparece en Catálogos Auxiliares de SgaCex.',
  },
  { nombre: 'buenas_practicas_fertilizantes', descripcion: 'Buenas prácticas fertilizantes', campos: ['Fertilizacion.BuenasPracticas.TipoBPF'] },
  { nombre: 'material_fertilizante', descripcion: 'Tipo de material fertilizante', campos: ['Fertilizacion.MaterialFertilizante.Material'] },
  {
    nombre: 'detalle_material_fertilizante',
    descripcion: 'Detalle del material fertilizante',
    campos: ['Fertilizacion.MaterialFertilizante.DetalleMaterial'],
    pendiente: 'El Excel de SgaCex tiene otra estructura (composición por producto); se carga en la fase 3.',
  },
  { nombre: 'tratamiento_estiercol', descripcion: 'Tratamiento de estiércoles', campos: ['Fertilizacion.MaterialFertilizante.TratamientoEstiercoles'] },
  { nombre: 'metodo_fertilizacion', descripcion: 'Método de aplicación de fertilizante', campos: ['Fertilizacion.AplicacionMaterialFertilizante.MetodoFertilizacion'] },
  { nombre: 'tipo_fertilizacion', descripcion: 'Tipos de fertilización', campos: ['Fertilizacion.AplicacionMaterialFertilizante.TipoFertilizacion'] },
  { nombre: 'macronutriente', descripcion: 'Macronutrientes (CAT-870)', campos: ['Fertilizacion.MaterialFertilizante.Macronutrientes.TipoMacroN'] },
  { nombre: 'micronutriente', descripcion: 'Micronutrientes (CAT-880)', campos: ['Fertilizacion.MaterialFertilizante.Micronutrientes.TipoMicroN'] },
  { nombre: 'metal_pesado', descripcion: 'Metales pesados (CAT-890)', campos: ['Fertilizacion.MaterialFertilizante.MetalesPesados.TipoMetalP'] },
  { nombre: 'tipo_analisis', descripcion: 'Tipo de análisis', campos: ['Analitica.TiposAnalisis.TipoAnalisis'] },
  { nombre: 'sustancia_analisis', descripcion: 'Sustancias activas detectadas en analítica', campos: ['Analitica.TiposSustancias.TipoSustancia'] },
  { nombre: 'material_analizado', descripcion: 'Material analizado', campos: ['Analitica.MaterialAnalizado'] },
  { nombre: 'microorganismo', descripcion: 'Microorganismos', campos: [] },
  { nombre: 'actividad_cubierta', descripcion: 'Actividad sobre la cubierta', campos: ['DatosCubierta.ActividadCubierta.ActSobreCubierta'] },
  { nombre: 'tipo_cobertura', descripcion: 'Coberturas de suelo', campos: ['DatosCubierta.TipoCobertura'], pendiente: 'No aparece en Catálogos Auxiliares de SgaCex.' },
  { nombre: 'tipo_labor', descripcion: 'Otras labores culturales', campos: ['LaboresCulturales.TipoLabor'] },
  { nombre: 'especie', descripcion: 'Especies animales', campos: ['Pastoreo.Animales.Especie'] },
  { nombre: 'detalle_actividad_agraria', descripcion: 'Detalle de la actividad agraria', campos: ['ActividadAgraria.DGCs.DetalleActividad.IdDetalleActividadAgraria'] },
  { nombre: 'tipo_material_vegetal', descripcion: 'Tipo de material vegetal', campos: [] },
  { nombre: 'detalle_material_vegetal', descripcion: 'Detalle del tipo de material vegetal', campos: [] },
  { nombre: 'categoria_produccion', descripcion: 'Categoría de producción', campos: [] },
  { nombre: 'estado_tratamiento', descripcion: 'Estados de tratamientos', campos: [] },
  { nombre: 'producto_exento', descripcion: 'Productos exentos de asesoramiento', campos: [] },
  { nombre: 'provincia', descripcion: 'Provincias (LV-20)', campos: ['ComercializacionVD.Provincia'], pendiente: 'Catálogo INE; no está en SgaCex.' },
  { nombre: 'municipio_ine', descripcion: 'Municipios INE (CAT-10)', campos: ['ComercializacionVD.Municipio'], pendiente: 'Catálogo INE; no está en SgaCex.' },
  { nombre: 'municipio_sigpac', descripcion: 'Municipios SIGPAC', campos: ['AltaDGC.Municipio'], pendiente: 'Sale de SIGPAC, no de SIEX.' },
  { nombre: 'pais', descripcion: 'Países', campos: ['ComercializacionVD.Pais'], pendiente: 'No está en SgaCex.' },
];

const NOMBRES_CUE = new Set(CATALOGOS_CUE.map((c) => c.nombre));

/** `GET /api/catalogos?nombres=plaga,eficacia`. */
export const catalogosQuerySchema = z
  .object({
    nombres: z
      .string()
      .transform((s) => [...new Set(s.split(',').map((n) => n.trim()).filter(Boolean))])
      .pipe(
        z
          .array(z.string().refine((n) => NOMBRES_CUE.has(n), { message: 'Catálogo desconocido' }))
          .min(1, 'Indica al menos un catálogo')
          .max(CATALOGOS_CUE.length),
      ),
  })
  .strict();
export type CatalogosQuery = z.infer<typeof catalogosQuerySchema>;

export interface CatalogoItem {
  codigo: number;
  descripcion: string;
  vigente: boolean;
  extra: Record<string, string>;
}

export interface CatalogosResponse {
  /** Por catálogo: la última versión cargada (null si no se ha cargado) y sus códigos. */
  catalogos: Record<string, { version: string | null; items: CatalogoItem[] }>;
}

/** Campos que el descriptor dice "catálogo" pero no tienen uno propio, con el motivo. */
export const CAMPOS_SIN_CATALOGO: Record<string, string> = {};

export interface FilaCatalogo {
  codigo: number;
  descripcion: string;
  vigente: boolean;
  /** Columnas propias del catálogo (abreviatura, número de registro…). */
  extra: Record<string, string>;
}

/**
 * Filas a guardar al cargar una versión nueva: las del fichero, más las que había
 * y ya no vienen, marcadas como no vigentes. Nunca se borra un código: puede estar
 * usado en anotaciones antiguas.
 */
export function planificarCarga(
  nuevas: FilaCatalogo[],
  existentes: { codigo: number; descripcion: string; extra?: Record<string, string> | null }[],
): FilaCatalogo[] {
  const enFichero = new Set(nuevas.map((f) => f.codigo));
  const retiradas = existentes
    .filter((e) => !enFichero.has(e.codigo))
    .map((e) => ({ codigo: e.codigo, descripcion: e.descripcion, vigente: false, extra: e.extra ?? {} }));
  return [...nuevas, ...retiradas].sort((a, b) => a.codigo - b.codigo);
}

/** Claves `catalogo:codigo` de las referencias que no son vigentes en su catálogo. */
export function codigosInvalidos(refs: { catalogo: string; codigo: number }[], vigentes: Set<string>): string[] {
  return refs.map((r) => `${r.catalogo}:${r.codigo}`).filter((k) => !vigentes.has(k));
}

/**
 * Lee una tabla entera en páginas. Supabase corta cada petición en el
 * máximo de filas del proyecto (1000 por defecto), y los catálogos de
 * plagas, enfermedades y malas hierbas juntos pueden superarlo.
 */
export async function collectPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize: number,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    all.push(...page);
    if (page.length < pageSize) return all;
  }
}
