/**
 * Del ticket de almazara al cuaderno de la Junta: cada ticket es una venta (la entrega
 * de ese día) y la cosecha de cada parcela en la campaña es una sola anotación que va
 * del primer al último ticket y suma sus kg. Funciones puras; el servicio las usa.
 *
 * La lectura automática (OCR) se equivoca a menudo: se usan siempre los datos que el
 * usuario haya corregido y se avisa de lo que parezca raro.
 */
import type { CreateActividadInput } from '../actividades/actividades.types';
import type { TicketFields } from './tickets.types';

/** Códigos SIEX por defecto en olivar. */
const PRODUCTO_ACEITUNAS = 1;
const UNIDAD_KG = 5;
/** Más que esto en una sola entrega es casi seguro un error de lectura. */
const KG_MAXIMOS_POR_TICKET = 50_000;

/** Lo corregido por el usuario manda; lo que no haya tocado sale de la lectura. */
export function camposDelTicket(t: { parsed: TicketFields | null; corrected: TicketFields | null }): TicketFields {
  const leidos = t.parsed ?? {};
  const corregidos = t.corrected ?? {};
  const claves = new Set([...Object.keys(leidos), ...Object.keys(corregidos)]) as Set<keyof TicketFields>;
  const campos: Record<string, unknown> = {};
  for (const k of claves) campos[k] = corregidos[k] !== undefined ? corregidos[k] : leidos[k];
  return campos as TicketFields;
}

/** "007" y "7" son el mismo número de polígono, parcela o recinto. */
const numero = (v: string | null | undefined): string | null => {
  const cifras = (v ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return cifras.length ? cifras : null;
};

export interface ParcelaParaTicket {
  id: string;
  sigpacRef: { poligono: string; parcela: string; recinto: string } | null;
  dgcIds: string[];
}

/** La parcela de la finca cuyo recinto es el que viene impreso en el ticket, o null. */
export function dgcsDelTicket(campos: TicketFields, parcelas: ParcelaParaTicket[]): { parcelaId: string; dgcIds: string[] } | null {
  const pol = numero(campos.poligono);
  const par = numero(campos.parcela);
  const rec = numero(campos.recinto);
  if (!pol || !par || !rec) return null;
  const p = parcelas.find(
    (x) => x.sigpacRef && numero(x.sigpacRef.poligono) === pol && numero(x.sigpacRef.parcela) === par && numero(x.sigpacRef.recinto) === rec,
  );
  return p && p.dgcIds.length ? { parcelaId: p.id, dgcIds: p.dgcIds } : null;
}

/** Lo que parece un error de lectura y conviene revisar antes de apuntarlo. */
export function avisosDelTicket(campos: TicketFields, campana: { inicio: string; fin: string | null }, hoy: string): string[] {
  const avisos: string[] = [];
  const kg = campos.kgAceituna;
  if (kg !== null && kg !== undefined && (kg <= 0 || kg > KG_MAXIMOS_POR_TICKET)) {
    avisos.push(`Los kg de aceituna (${kg.toLocaleString('es-ES')}) parecen un error de lectura.`);
  }
  const f = campos.fecha;
  if (f) {
    if (f > hoy) avisos.push('La fecha del ticket es futura: revisa que esté bien leída.');
    else if (f < campana.inicio || (campana.fin !== null && f > campana.fin)) {
      avisos.push('La fecha del ticket está fuera de la campaña.');
    }
  }
  return avisos;
}

export type FaltaEnTicket = { falta: 'fecha' | 'kg' };

/** La venta de la entrega de ese día. */
export function ventaDesdeTicket(campos: TicketFields, dgcIds: string[], campanaId: string): CreateActividadInput | FaltaEnTicket {
  if (!campos.fecha) return { falta: 'fecha' };
  if (campos.kgAceituna === null || campos.kgAceituna === undefined) return { falta: 'kg' };
  return {
    type: 'venta',
    performedAt: campos.fecha,
    campanaId,
    dgcs: dgcIds.map((dgcId) => ({ dgcId })),
    photos: [],
    datosCue: {
      productoVegetal: PRODUCTO_ACEITUNAS,
      tipoVenta: 1,
      cantidad: campos.kgAceituna,
      unidad: UNIDAD_KG,
      ...(campos.numeroTicket ? { numFactura: campos.numeroTicket.slice(0, 50) } : {}),
      ...(campos.almazara ? { comprador: { razonSocial: campos.almazara.slice(0, 150) } } : {}),
    },
  };
}

/** Una cosecha nueva de una parcela; las fechas y los kg los pone después `resumenCosecha`. */
export function cosechaNueva(dgcIds: string[], fecha: string, campanaId: string): CreateActividadInput {
  return {
    type: 'cosecha',
    performedAt: fecha,
    campanaId,
    dgcs: dgcIds.map((dgcId) => ({ dgcId, datos: { productoCosechado: PRODUCTO_ACEITUNAS } })),
    photos: [],
    datosCue: { cosechaSiega: 1, unidad: UNIDAD_KG },
  };
}

/** Del primer al último ticket, sumando los kg. */
export function resumenCosecha(tickets: Array<{ fecha: string; kg: number }>): { inicio: string; fin: string; kg: number } | null {
  if (tickets.length === 0) return null;
  const fechas = tickets.map((t) => t.fecha).sort();
  const kg = Math.round(tickets.reduce((s, t) => s + t.kg, 0) * 100) / 100;
  return { inicio: fechas[0]!, fin: fechas[fechas.length - 1]!, kg };
}

export function mismasDgcs(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/**
 * Datos de una venta ya apuntada, rehechos con lo que dice ahora el ticket. El comprador sale
 * de la almazara del ticket: si ya no hay almazara se quita; si cambia, se cambia el nombre y
 * se queda lo que el usuario añadió a mano (NIF, dirección…).
 */
export function datosVentaActualizados(
  anterior: Record<string, unknown>,
  nueva: Record<string, unknown>,
): Record<string, unknown> {
  const { comprador: compradorAnterior, ...resto } = anterior;
  const r: Record<string, unknown> = { ...resto, ...nueva };
  if (nueva['comprador'] && typeof nueva['comprador'] === 'object') {
    const previo = compradorAnterior && typeof compradorAnterior === 'object' ? (compradorAnterior as Record<string, unknown>) : {};
    r['comprador'] = { ...previo, ...(nueva['comprador'] as Record<string, unknown>) };
  }
  return r;
}

/** Lo más que admite la Junta en la cantidad de una cosecha (6 enteros y 2 decimales). */
export const MAX_KG_COSECHA = 999999.99;

/** Mensaje si la suma de los tickets no cabe en la cosecha de la Junta; null si cabe. */
export function avisoCosechaDemasiadoGrande(kg: number): string | null {
  if (kg <= MAX_KG_COSECHA) return null;
  return (
    `La cosecha de esta parcela sumaría ${Math.round(kg).toLocaleString('es-ES')} kg, más de lo que admite la Junta (999.999 kg). ` +
    'Revisa los kg de los tickets: puede que alguno esté mal leído.'
  );
}
