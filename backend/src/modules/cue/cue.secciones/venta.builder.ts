/** Datos guardados de ComercializacionVD → campos oficiales del cuaderno. */
import type { ParteConDatos } from '../cue.builder';
import { limpio } from './tratamFito.builder';
import type { VentaDatos } from './venta.types';

export function construirVenta(parte: ParteConDatos): Record<string, unknown> {
  const d = parte.actividad.datos as VentaDatos;
  const c = d.comprador;
  return limpio({
    ProductoVegetal: d.productoVegetal,
    TipoVenta: d.tipoVenta,
    Cantidad: d.cantidad,
    Unidad: d.unidad,
    NumFactura: d.numFactura,
    NumLote: d.numLote,
    NumRegDigital: d.numRegDigital,
    // El comprador va en el primer nivel de la venta, no en un bloque aparte.
    IdComprador: c?.nif,
    Nombre: c?.nombre,
    PrimerApellido: c?.primerApellido,
    SegundoApellido: c?.segundoApellido,
    RazonSocial: c?.razonSocial,
    Direccion: c?.direccion,
    Provincia: c?.provincia,
    Municipio: c?.municipio,
    CP: c?.cp,
    Pais: c?.pais,
  });
}
