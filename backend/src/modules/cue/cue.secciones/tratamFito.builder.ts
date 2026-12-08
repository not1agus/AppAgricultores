/** Datos guardados de TratamFito → campos oficiales del cuaderno. */
import type { Aplicador, Asesor, ProductoFito } from '../cue.bloques.types';
import type { ParteConDatos } from '../cue.builder';
import { fechaCue } from '../cue.types';
import type { DgcTratamFito, TratamFitoDatos } from './tratamFito.types';

type Json = Record<string, unknown>;

/** Quita las claves sin valor (el cuaderno no quiere campos vacíos). */
export function limpio(o: Json): Json {
  return Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '') && !(Array.isArray(v) && v.length === 0),
    ),
  );
}

const lista = (codigos: number[] | undefined) => (codigos && codigos.length ? codigos : undefined);

export function productoOficial(p: ProductoFito): Json {
  return limpio({
    TipoProducto: p.tipoProducto,
    NumRegistro: p.numRegistro,
    // El esquema 3.11.4 la pone en el producto (una), no en MateriaActivaFormulado como el Excel.
    MateriaActiva: p.materiasActivas?.[0],
    Dosis: p.dosis,
    Cantidad: p.cantidad,
    Unidad: p.unidad,
  });
}

export function aplicadorOficial(a: Aplicador): Json {
  const e = a.equipo;
  return {
    AplicadorEmpresa: limpio({ NumROPO: a.numRopo }),
    EquipoAplicador: limpio({
      NumROMA: e.numRoma,
      NumREGANIP: e.numReganip,
      EquipoPropio: e.equipoPropio,
      IdEquipoAplicador: e.idEquipoAplicador,
      PotenciaMaquinaria: e.potencia,
      UnidadesMedida: e.unidadesMedida,
      AplicacionManual: e.aplicacionManual,
      HorasUtilizacion: e.horasUtilizacion,
      TipoMaquinariaUNE: e.tipoMaquinariaUne,
      TipoEnergia: e.tipoEnergia,
      NumRepeticiones: e.numRepeticiones,
      Duracion: e.duracion,
    }),
  };
}

export function asesorOficial(a: Asesor): Json {
  return limpio({
    NumROPO: a.numRopo,
    Fecha: a.fecha ? fechaCue(a.fecha) : undefined,
    Validacion: a.validacion,
    Observaciones: a.observaciones,
    Confirmacion: a.confirmacion,
    Contrato: a.contrato,
  });
}

/** Datos de cada DGC en un tratamiento → EstadoFenologico, HuertaVivero, Cubiertas. */
export function dgcTratamFitoOficial(d: DgcTratamFito): Json {
  return limpio({
    EstadoFenologico: d.estadoFenologico,
    HuertaVivero: d.huertaVivero?.map((Producto) => ({ Producto })),
    Cubiertas: d.cubiertas?.map((TipoCobertura) => ({ TipoCobertura })),
  });
}

export function construirTratamFito(parte: ParteConDatos): Json {
  const d = parte.actividad.datos as TratamFitoDatos;
  const p = d.problematica ?? {};
  const o = d.otrasActuaciones;
  return limpio({
    HoraTratamiento: d.horaTratamiento,
    FechaSeca: d.fechaSeca ? fechaCue(d.fechaSeca) : undefined,
    Actividad: d.actividadCubierta,
    ProblematicaFito: {
      ...(lista(p.enfermedades) ? { Enfermedades: { TipoEnfermedad: p.enfermedades } } : {}),
      ...(lista(p.plagas) ? { ArtropodosGasteropodos: { TipoPlaga: p.plagas } } : {}),
      ...(lista(p.malasHierbas) ? { MalasHierbas: { TipoMalaHierba: p.malasHierbas } } : {}),
      ...(lista(p.reguladores) ? { ReguladoresOtros: { TipoRegulador: p.reguladores } } : {}),
    },
    Justificaciones: (d.justificaciones ?? []).map((JustAct) => ({ JustAct })),
    OtrasActuacionesFito: o
      ? limpio({
          TipoMedida: o.tipoMedida,
          Cantidad: o.cantidad,
          Unidad: o.unidad,
          NumRegistroMDF: o.numRegistroMdf,
          BuenasPracticas: o.buenasPracticas,
        })
      : undefined,
    ProductosFito: (d.productos ?? []).map(productoOficial),
    IdentificadorAplicador: (d.aplicadores ?? []).map(aplicadorOficial),
    AsesorValidacion: d.asesor ? asesorOficial(d.asesor) : undefined,
    Eficacia: d.eficacia,
    Observaciones: d.observaciones,
  });
}
