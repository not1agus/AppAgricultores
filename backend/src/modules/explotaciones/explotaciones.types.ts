import { z } from 'zod';
import type { ViaIuws } from '../iuws/iuws.types';

/**
 * Explotación agraria: la cabecera de cada cuaderno que se envía a la Junta
 * (CAExplotacion, IdTitular, CodigoRea, CodigoSIEX…). Agrupa una o varias fincas.
 */

export const ENTORNOS = ['integracion', 'produccion'] as const;
export type Entorno = (typeof ENTORNOS)[number];

/**
 * Patrones oficiales de la hoja "Patrones texto" del descriptor: CIF, NIF (sin I, Ñ,
 * O ni U como letra final) y NIE.
 */
export const PATRON_NIF = /^([A-HJP-SUV][0-9]{7}[0-9A-J]|[0-9]{8}[A-HJ-NP-TV-Z]|[XYZ][0-9]{7}[A-Z])$/;

const nif = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(PATRON_NIF, 'NIF, NIE o CIF no válido'));

const campos = {
  nombre: z.string().trim().min(1).max(200),
  entorno: z.enum(ENTORNOS),
  /** Organismo pagador; Andalucía es "01". */
  caExplotacion: z.string().regex(/^\d{2}$/, 'Código de comunidad autónoma de dos cifras'),
  idTitular: nif,
  codigoRea: z
    .string()
    .transform((s) => s.trim().toUpperCase())
    .pipe(z.string().regex(/^ES\d{12}$/, 'El código REA es ES seguido de 12 cifras')),
  codigoSiex: z
    .string()
    .transform((s) => s.trim().toUpperCase())
    .pipe(z.string().length(14, 'El código SIEX tiene 14 caracteres')),
};

export const createExplotacionSchema = z
  .object({
    nombre: campos.nombre,
    entorno: campos.entorno.default('produccion'),
    caExplotacion: campos.caExplotacion,
    idTitular: campos.idTitular,
    codigoRea: campos.codigoRea,
    codigoSiex: campos.codigoSiex.optional(),
  })
  .strict();
export type CreateExplotacionInput = z.infer<typeof createExplotacionSchema>;

export const updateExplotacionSchema = z
  .object({
    nombre: campos.nombre.optional(),
    caExplotacion: campos.caExplotacion.optional(),
    idTitular: campos.idTitular.optional(),
    codigoRea: campos.codigoRea.optional(),
    codigoSiex: campos.codigoSiex.nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nada que cambiar');
export type UpdateExplotacionInput = z.infer<typeof updateExplotacionSchema>;

export const explotacionIdParamsSchema = z.object({ id: z.string().uuid() });

export const linkFincaSchema = z.object({ fincaId: z.string().uuid() }).strict();
export type LinkFincaInput = z.infer<typeof linkFincaSchema>;

export type AutorizacionEstado = 'pendiente' | 'autorizada' | 'denegada';

export interface ExplotacionRow {
  id: string;
  owner_id: string;
  nombre: string;
  entorno: Entorno;
  ca_explotacion: string;
  id_titular: string;
  codigo_rea: string;
  codigo_siex: string | null;
  unidad_gestora: string | null;
  id_cuaderno: number | null;
  autorizacion_estado: AutorizacionEstado;
  rea_sincronizado_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Explotacion {
  id: string;
  ownerId: string;
  nombre: string;
  entorno: Entorno;
  caExplotacion: string;
  idTitular: string;
  codigoRea: string;
  codigoSiex: string | null;
  idCuaderno: number | null;
  autorizacionEstado: AutorizacionEstado;
  reaSincronizadoAt: string | null;
  /** El usuario que pregunta es el dueño (puede editar y enviar). */
  esDueno: boolean;
  /** El usuario puede enviar a la Junta (dueño o miembro con permiso). */
  puedeEnviarCue: boolean;
  fincaIds: string[];
}

export function toExplotacion(row: ExplotacionRow, userId: string, puedeEnviarMiembro: boolean, fincaIds: string[]): Explotacion {
  const esDueno = row.owner_id === userId;
  return {
    id: row.id,
    ownerId: row.owner_id,
    nombre: row.nombre,
    entorno: row.entorno,
    caExplotacion: row.ca_explotacion,
    idTitular: row.id_titular,
    codigoRea: row.codigo_rea,
    codigoSiex: row.codigo_siex,
    idCuaderno: row.id_cuaderno,
    autorizacionEstado: row.autorizacion_estado,
    reaSincronizadoAt: row.rea_sincronizado_at,
    esDueno,
    puedeEnviarCue: esDueno || puedeEnviarMiembro,
    fincaIds,
  };
}

/** Medidas preventivas/culturales de gestión integrada de plagas de una campaña (catálogo medida_preventiva). */
export const medidasPreventivasSchema = z
  .object({
    anio: z.number().int().min(2000).max(2100),
    medidas: z
      .array(z.number().int().min(0).max(99))
      .max(30)
      .refine((l) => new Set(l).size === l.length, 'Hay medidas repetidas.'),
  })
  .strict();
export type MedidasPreventivasInput = z.infer<typeof medidasPreventivasSchema>;

export const medidasQuerySchema = z.object({ anio: z.coerce.number().int().min(2000).max(2100) });

/** Traer los recintos del REA. Con `fincaIdParaNuevas`, crea ahí las parcelas que falten. */
export const sincronizarReaSchema = z.object({ fincaIdParaNuevas: z.string().uuid().optional() }).strict();
export type SincronizarReaInput = z.infer<typeof sincronizarReaSchema>;

export interface ResumenRea {
  codigoRea: string;
  sincronizadoAt: string;
  parcelasCreadas: number;
  dgcsNuevas: number;
  dgcsActualizadas: number;
  enlazadas: Array<{ parcelaId: string; parcelaNombre: string; codigoDgc: string; cultivo: number | null; variedad: number | null }>;
  /** Recintos del REA sin parcela en la app. `referencia`: prov-mun-agr-zona-pol-parc-rec. */
  sinParcela: Array<{ referencia: string; codigoDgc: string; superficieHa: number | null; cultivo: number | null; variedad: number | null }>;
  parcelasSinDgc: Array<{ id: string; nombre: string }>;
  /** DGC que se trajeron antes del REA y ya no vienen: no se tocan, solo se avisa. */
  yaNoEstan: Array<{ parcelaId: string; parcelaNombre: string; codigoDgc: string }>;
  /** Con qué llave se leyó: el permiso del productor o Campolivo como entidad. */
  via: ViaIuws;
}
