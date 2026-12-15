/**
 * Bloques que se repiten en varias secciones del cuaderno (maquinaria, productos,
 * problemática, aplicador, asesor…), con nombres internos en español y los mismos
 * tipos, longitudes y reglas que el descriptor 3.11.4. Los usan los datos de cada
 * sección (`actividades.datos_cue`) y los formularios de la app.
 */
import { z } from 'zod';

/** Patrón oficial (hoja "Patrones texto") más NIE. */
export const PATRON_NIF_OFICIAL = /^([A-HJP-SUV][0-9]{7}[0-9A-J]|[0-9]{8}[A-HJ-NP-TV-Z]|[XYZ][0-9]{7}[A-Z])$/;
/** "Datos personales": cualquier carácter excepto = | * ¿ ? # @ % $ */
const SIN_PROHIBIDOS = /^[^=|*¿?#@%$]+$/;

const entero = (cifras: number) => z.number().int().min(0).max(10 ** cifras - 1);
const decimal = (enteras: number, decimales: number) =>
  z
    .number()
    .min(0)
    .max(10 ** enteras - 10 ** -decimales)
    .refine((n) => (String(n).split('.')[1] ?? '').length <= decimales, `Como mucho ${decimales} decimales`);
/**
 * Texto al guardar: puede quedar vacío (un borrador). Que falte lo señala la validación
 * del envío (el constructor no manda textos vacíos).
 */
const texto = (max: number) => z.string().trim().max(max);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');
const textoPersonal = (max: number) =>
  texto(max).refine((t) => t === '' || SIN_PROHIBIDOS.test(t), 'No puede llevar ninguno de estos caracteres: = | * ¿ ? # @ % $');

// ---------------------------------------------------------------------------
// Productos fitosanitarios
// ---------------------------------------------------------------------------

/** TipoProducto 4: autorización excepcional (exige materia activa). */
export const TIPO_PRODUCTO_EXCEPCIONAL = 4;

export const productoFitoSchema = z
  .object({
    tipoProducto: entero(1),
    numRegistro: texto(10).optional(),
    /** Materias activas del formulado (MateriaActivaFormulado.MateriaActiva). */
    materiasActivas: z.array(entero(5)).max(20).optional(),
    dosis: decimal(5, 3).optional(),
    cantidad: decimal(6, 2).optional(),
    unidad: entero(2),
    // Solo de la app (no están en ProductosFito de la Junta y nunca se envían): el nombre
    // de la etiqueta y el plazo de seguridad, para la exportación y el aviso de recolección.
    nombreComercial: z.string().trim().min(1).max(200).optional(),
    plazoSeguridadDias: z.number().int().min(0).max(365).optional(),
  })
  .strict()
  .refine((p) => !(p.dosis !== undefined && p.cantidad !== undefined), {
    message: 'Indica la dosis o la cantidad del producto, nunca las dos.',
    path: ['dosis'],
  })
  .refine((p) => p.tipoProducto !== TIPO_PRODUCTO_EXCEPCIONAL || (p.materiasActivas?.length ?? 0) > 0, {
    message: 'En una autorización excepcional hay que indicar la materia activa.',
    path: ['materiasActivas'],
  });
export type ProductoFito = z.infer<typeof productoFitoSchema>;

// ---------------------------------------------------------------------------
// Problemática y justificación
// ---------------------------------------------------------------------------

const codigos = z.array(entero(3)).max(50);

export const problematicaSchema = z
  .object({
    enfermedades: codigos.optional(),
    plagas: codigos.optional(),
    malasHierbas: codigos.optional(),
    reguladores: codigos.optional(),
  })
  .strict()
  .refine((p) => Object.values(p).some((l) => (l?.length ?? 0) > 0), {
    message: 'Indica al menos una plaga, enfermedad, mala hierba o regulador.',
  });
export type Problematica = z.infer<typeof problematicaSchema>;

export const justificacionesSchema = z
  .array(entero(1))
  .min(1, 'Indica al menos una justificación del tratamiento.')
  .max(10)
  .refine((l) => new Set(l).size === l.length, 'Hay justificaciones repetidas.');

export const eficaciaSchema = entero(1);

// ---------------------------------------------------------------------------
// Maquinaria y equipo aplicador
// ---------------------------------------------------------------------------

/** Maquinaria de Cosecha, Siembra y Labores (todos sus campos son obligatorios). */
export const maquinariaSchema = z
  .object({
    tipoMaquinariaUne: texto(12),
    potencia: decimal(6, 2),
    unidadesMedida: entero(2),
    tipoEnergia: entero(2),
    numRepeticiones: entero(3),
    /** Entera: el esquema oficial dice integer aunque el Excel diga number(8,2). */
    duracion: z.number().int().min(0).max(999999),
  })
  .strict();
export type Maquinaria = z.infer<typeof maquinariaSchema>;

/** EquipoAplicador de los tratamientos fitosanitarios. */
export const equipoAplicadorSchema = z
  .object({
    aplicacionManual: z.boolean(),
    equipoPropio: z.boolean().optional(),
    numRoma: texto(12).optional(),
    numReganip: texto(12).optional(),
    idEquipoAplicador: texto(50).optional(),
    tipoMaquinariaUne: texto(12).optional(),
    potencia: decimal(6, 2).optional(),
    unidadesMedida: entero(2).optional(),
    tipoEnergia: entero(2).optional(),
    numRepeticiones: entero(3).optional(),
    duracion: decimal(6, 2).optional(),
    horasUtilizacion: decimal(6, 2).optional(),
  })
  .strict()
  // El esquema oficial exige exactamente uno de los tres (oneOf); al guardar, nunca más de uno.
  .refine((e) => [e.numRoma, e.numReganip, e.idEquipoAplicador].filter(Boolean).length <= 1, {
    message: 'Indica solo uno: el ROMA, el REGANIP o la descripción del equipo, nunca más de uno.',
    path: ['numRoma'],
  });
export type EquipoAplicador = z.infer<typeof equipoAplicadorSchema>;

export const aplicadorSchema = z
  .object({
    /** ROPO del aplicador o de la empresa aplicadora. */
    numRopo: texto(14),
    equipo: equipoAplicadorSchema,
  })
  .strict();
export type Aplicador = z.infer<typeof aplicadorSchema>;

// ---------------------------------------------------------------------------
// Asesor, agua y personas
// ---------------------------------------------------------------------------

export const asesorSchema = z
  .object({
    numRopo: texto(14),
    fecha: fecha.optional(),
    validacion: z.boolean().optional(),
    observaciones: z.string().trim().max(200).optional(),
    confirmacion: z.boolean().optional(),
    contrato: z.boolean().optional(),
  })
  .strict();
export type Asesor = z.infer<typeof asesorSchema>;

export const origenAguaSchema = z
  .array(entero(1))
  .min(1, 'Indica al menos un origen del agua.')
  .refine((l) => new Set(l).size === l.length, 'Hay orígenes repetidos.');

const nifOficial = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(PATRON_NIF_OFICIAL, 'NIF, NIE o CIF no válido'));

const camposPersona = z
  .object({
    nif: nifOficial,
    nombre: textoPersonal(150).optional(),
    primerApellido: textoPersonal(50).optional(),
    segundoApellido: textoPersonal(50).optional(),
    razonSocial: textoPersonal(150).optional(),
    direccion: textoPersonal(150).optional(),
    /** Provincia INE (LV-20), dos cifras. */
    provincia: z.string().regex(/^\d{2}$/, 'Provincia de dos cifras').optional(),
    /** Municipio INE (CAT-10), tres cifras. */
    municipio: z.string().regex(/^\d{3}$/, 'Municipio de tres cifras').optional(),
    cp: z.string().regex(/^\d{5}$/, 'Código postal de 5 cifras').optional(),
    pais: texto(4).optional(),
  })
  .strict();

const conNombre = { message: 'Indica el nombre o la razón social.', path: ['nombre'] };

/** Persona con NIF obligatorio: NIF oficial y datos personales sin caracteres prohibidos. */
export const personaSchema = camposPersona.refine((p) => Boolean(p.nombre || p.razonSocial), conNombre);
export type Persona = z.infer<typeof personaSchema>;

/** Comprador de una venta (ComercializacionVD): como una persona, pero el NIF es opcional. */
export const compradorSchema = camposPersona
  .extend({ nif: nifOficial.optional() })
  .refine((p) => Boolean(p.nombre || p.razonSocial), conNombre);
export type Comprador = z.infer<typeof compradorSchema>;
