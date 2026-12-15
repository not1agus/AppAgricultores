/** Datos guardados de Cosecha → campos oficiales del cuaderno. */
import type { Maquinaria } from '../cue.bloques.types';
import type { ParteConDatos } from '../cue.builder';
import type { CosechaDatos, DgcCosecha } from './cosecha.types';
import { limpio } from './tratamFito.builder';

type Json = Record<string, unknown>;

export function maquinariaOficial(m: Maquinaria): Json {
  return {
    TipoMaquinariaUNE: m.tipoMaquinariaUne,
    PotenciaMaquinaria: m.potencia,
    UnidadesMedida: m.unidadesMedida,
    TipoEnergia: m.tipoEnergia,
    NumRepeticiones: m.numRepeticiones,
    Duracion: m.duracion,
  };
}

export function dgcCosechaOficial(d: DgcCosecha): Json {
  return limpio({
    ProductoCosechado: d.productoCosechado,
    Cubiertas: d.cubiertas?.map((TipoCobertura) => ({ TipoCobertura })),
  });
}

/** Los sí/no obligatorios van siempre: si el usuario no los marca, es que no. */
export function construirCosecha(parte: ParteConDatos): Json {
  const d = parte.actividad.datos as CosechaDatos;
  return limpio({
    CosechaSiega: d.cosechaSiega ?? 1,
    Cantidad: d.cantidad,
    Unidad: d.unidad,
    FinalidadCosecha: (d.finalidades ?? []).map((IdFinalidad) => ({ IdFinalidad })),
    GestionInsumos: d.gestionInsumos ?? false,
    DestinoRestoVeg: (d.destinosResto ?? []).map((IdDestinoRest) => ({ IdDestinoRest })),
    SemillasSiembra: d.semillasSiembra ?? false,
    Plantas: d.plantas ?? false,
    SinCosechado: d.sinCosechado ?? false,
    DepositadoSuelo: d.depositadoSuelo ?? false,
    Maquinaria: (d.maquinaria ?? []).map(maquinariaOficial),
  });
}
