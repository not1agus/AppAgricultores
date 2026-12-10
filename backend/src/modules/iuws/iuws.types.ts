import { z } from 'zod';

/** Lo que manda la Junta a la URL de vuelta tras identificar al agricultor. */
export const callbackQuerySchema = z.object({
  peticion: z.string().regex(/^\d{12}$/),
  token: z
    .string()
    .max(8192)
    .regex(/^(Bearer\s+)?[\w-]+\.[\w+/=-]+\.[\w+/=-]+$/),
});
export type CallbackQuery = z.infer<typeof callbackQuerySchema>;

export const iniciarBodySchema = z.object({ explotacionId: z.string().uuid() }).strict();
export type IniciarBody = z.infer<typeof iniciarBodySchema>;

export const peticionParamsSchema = z.object({ peticion: z.string().regex(/^\d{12}$/) });

export interface InicioConexion {
  /** La app abre `/api/iuws/ir/{peticion}` en el navegador. */
  peticion: string;
}

/** Con qué llave se habló con la Junta: el permiso del productor o el certificado de Campolivo. */
export type ViaIuws = 'productor' | 'entidad';

export interface EstadoConexion {
  conectado: boolean;
  /** NIF con el que se identificó (null si nunca conectó). */
  nif: string | null;
  /** Hasta cuándo vale el permiso (ISO). */
  caducaAt: string | null;
}
