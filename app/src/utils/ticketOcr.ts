/**
 * Datos que se esperan de cada tipo de ticket y cuáles siguen vacíos, para avisar
 * de que el lector (OCR) no ha podido leerlos todos.
 *
 * - Ingreso: albarán de entrega de aceituna (los kilos, la fecha…). El rendimiento,
 *   el aceite y los importes suelen venir después, en la liquidación: no se piden.
 * - Gasto: lo que se paga a la almazara o a un proveedor.
 */
export type TipoTicket = 'ingreso' | 'gasto';

const ESPERADOS: Record<TipoTicket, Array<{ campo: string; nombre: string }>> = {
  ingreso: [
    { campo: 'numeroTicket', nombre: 'nº de ticket' },
    { campo: 'almazara', nombre: 'almazara' },
    { campo: 'fecha', nombre: 'fecha' },
    { campo: 'kgAceituna', nombre: 'kilos de aceituna' },
    { campo: 'calidad', nombre: 'calidad' },
    { campo: 'variedad', nombre: 'variedad' },
    { campo: 'lavada', nombre: 'lavada' },
  ],
  gasto: [
    { campo: 'numeroTicket', nombre: 'nº de ticket' },
    { campo: 'almazara', nombre: 'almazara' },
    { campo: 'fecha', nombre: 'fecha' },
    { campo: 'totalEur', nombre: 'total (€)' },
  ],
};

/** Nombres de los datos esperados que siguen vacíos en el formulario. */
export function camposSinLeer(
  valores: Record<string, string | boolean | null | undefined>,
  tipo: TipoTicket,
): string[] {
  return ESPERADOS[tipo]
    .filter(({ campo }) => {
      const v = valores[campo];
      return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
    })
    .map(({ nombre }) => nombre);
}
