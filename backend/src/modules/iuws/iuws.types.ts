import { z } from 'zod';

/** Lo que manda la Junta a la URL de vuelta tras identificar al agricultor. */
export const callbackQuerySchema = z.object({
  peticion: z.string().regex(/^\d{12}$/),
  token: z
    .string()
    .max(8192)
    .regex(/^(Bearer\s+)?[\w-]+\.[\w-]+\.[\w-]+$/),
});
export type CallbackQuery = z.infer<typeof callbackQuerySchema>;

export interface InicioConexion {
  /** Dirección de la Junta donde el agricultor se identifica. */
  url: string;
}

export interface EstadoConexion {
  conectado: boolean;
  /** NIF con el que se identificó (null si nunca conectó). */
  nif: string | null;
  /** Hasta cuándo vale el permiso (ISO). */
  caducaAt: string | null;
}
