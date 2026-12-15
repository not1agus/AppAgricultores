/**
 * De dónde sale cada campo del cuaderno oficial en la app, o por qué no aplica.
 * La prueba de cobertura (cue.coverage.test.ts) exige una entrada por cada campo,
 * salvo los de las secciones de SECCIONES_PENDIENTES, que se vacía fase a fase.
 */
import estructura from './schema/estructura-cuaderno-3.11.4.json';
import { CUE_SECCIONES, type CueSeccion } from './cue.types';

export type OrigenCampo = { origen: string } | { noAplica: string };

export const MAPA_CUE: Record<string, OrigenCampo> = {
  'CUADERNO.CodigoSIEX': { origen: 'explotaciones.codigo_siex' },
  'CUADERNO.CAExplotacion': { origen: 'explotaciones.ca_explotacion' },
  'CUADERNO.IdTitular': { origen: 'explotaciones.id_titular' },
  'CUADERNO.IdCuaderno': { origen: 'explotaciones.id_cuaderno (lo devuelve la Junta)' },
  'CUADERNO.UnidadGestora': { origen: 'explotaciones.unidad_gestora ?? CUE_UNIDAD_GESTORA_CIF ?? id_titular' },
  'CUADERNO.CodigoRea': { origen: 'explotaciones.codigo_rea' },
  'CUADERNO.DatosExplotacion.MedidaPreventivaCultural.IdMedidaPreventCultural': {
    origen: 'explotacion_medidas_preventivas.id_medida (por año de campaña)',
  },
  // TratamFito (fase 1)
  'CUADERNO.ActividadesExplotacion.TratamFito.IdAjenaTratamFito': { origen: 'cue_partes.id_ajena' },
  'CUADERNO.ActividadesExplotacion.TratamFito.Borrar': { origen: 'cue_partes.borrar' },
  'CUADERNO.ActividadesExplotacion.TratamFito.FechaInicio': { origen: 'actividades.performed_at' },
  'CUADERNO.ActividadesExplotacion.TratamFito.FechaFin': { origen: 'actividades.datos_cue.fechaFin ?? performed_at' },
  'CUADERNO.ActividadesExplotacion.TratamFito.HoraTratamiento': { origen: 'datos_cue.horaTratamiento' },
  'CUADERNO.ActividadesExplotacion.TratamFito.FechaSeca': { origen: 'datos_cue.fechaSeca' },
  'CUADERNO.ActividadesExplotacion.TratamFito.Actividad': { origen: 'datos_cue.actividadCubierta' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoDGC': { origen: 'dgcs.codigo_dgc' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoDGCAjena': { origen: 'dgcs.codigo_dgc_ajena' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoCultivo': { origen: 'dgcs.codigo_cultivo' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.Superficie': { origen: 'actividad_dgcs.superficie_ha ?? dgcs.superficie_ha' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.EstadoFenologico': { origen: 'actividad_dgcs.datos.estadoFenologico' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.HuertaVivero.Producto': { origen: 'actividad_dgcs.datos.huertaVivero[]' },
  'CUADERNO.ActividadesExplotacion.TratamFito.DGCs.Cubiertas.TipoCobertura': { origen: 'actividad_dgcs.datos.cubiertas[]' },
  'CUADERNO.ActividadesExplotacion.TratamFito.Justificaciones.JustAct': { origen: 'datos_cue.justificaciones[]' },
  'CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito.TipoMedida': { origen: 'datos_cue.otrasActuaciones.tipoMedida' },
  'CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito.Cantidad': { origen: 'datos_cue.otrasActuaciones.cantidad' },
  'CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito.Unidad': { origen: 'datos_cue.otrasActuaciones.unidad' },
  'CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito.NumRegistroMDF': { origen: 'datos_cue.otrasActuaciones.numRegistroMdf' },
  'CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito.BuenasPracticas': { origen: 'datos_cue.otrasActuaciones.buenasPracticas' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.TipoProducto': { origen: 'datos_cue.productos[].tipoProducto' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.NumRegistro': { origen: 'datos_cue.productos[].numRegistro' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.MateriaActivaFormulado.MateriaActiva': { origen: 'datos_cue.productos[].materiasActivas[0] → ProductosFito.MateriaActiva (forma del esquema 3.11.4)' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Dosis': { origen: 'datos_cue.productos[].dosis' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Cantidad': { origen: 'datos_cue.productos[].cantidad' },
  'CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Unidad': { origen: 'datos_cue.productos[].unidad' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.AplicadorEmpresa.NumROPO': { origen: 'datos_cue.aplicadores[].numRopo' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.NumROMA': { origen: 'datos_cue.aplicadores[].equipo.numRoma' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.NumREGANIP': { origen: 'datos_cue.aplicadores[].equipo.numReganip' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.EquipoPropio': { origen: 'datos_cue.aplicadores[].equipo.equipoPropio' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.IdEquipoAplicador': { origen: 'datos_cue.aplicadores[].equipo.idEquipoAplicador' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.PotenciaMaquinaria': { origen: 'datos_cue.aplicadores[].equipo.potencia' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.UnidadesMedida': { origen: 'datos_cue.aplicadores[].equipo.unidadesMedida' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.AplicacionManual': { origen: 'datos_cue.aplicadores[].equipo.aplicacionManual' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.HorasUtilizacion': { origen: 'datos_cue.aplicadores[].equipo.horasUtilizacion' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.TipoMaquinariaUNE': { origen: 'datos_cue.aplicadores[].equipo.tipoMaquinariaUne' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.TipoEnergia': { origen: 'datos_cue.aplicadores[].equipo.tipoEnergia' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.NumRepeticiones': { origen: 'datos_cue.aplicadores[].equipo.numRepeticiones' },
  'CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.Duracion': { origen: 'datos_cue.aplicadores[].equipo.duracion' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.NumROPO': { origen: 'datos_cue.asesor.numRopo' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.Fecha': { origen: 'datos_cue.asesor.fecha' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.Validacion': { origen: 'datos_cue.asesor.validacion' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.Observaciones': { origen: 'datos_cue.asesor.observaciones' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.Confirmacion': { origen: 'datos_cue.asesor.confirmacion' },
  'CUADERNO.ActividadesExplotacion.TratamFito.AsesorValidacion.Contrato': { origen: 'datos_cue.asesor.contrato' },
  'CUADERNO.ActividadesExplotacion.TratamFito.Eficacia': { origen: 'datos_cue.eficacia' },
  'CUADERNO.ActividadesExplotacion.TratamFito.Observaciones': { origen: 'datos_cue.observaciones' },
  // Cosecha (fase 2)
  'CUADERNO.ActividadesExplotacion.Cosecha.IdAjenaCosecha': { origen: 'cue_partes.id_ajena' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Borrar': { origen: 'cue_partes.borrar' },
  'CUADERNO.ActividadesExplotacion.Cosecha.CosechaSiega': { origen: 'datos_cue.cosechaSiega ?? 1' },
  'CUADERNO.ActividadesExplotacion.Cosecha.FechaInicio': { origen: 'actividades.performed_at' },
  'CUADERNO.ActividadesExplotacion.Cosecha.FechaFin': { origen: 'actividades.datos_cue.fechaFin ?? performed_at' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Cantidad': { origen: 'datos_cue.cantidad' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Unidad': { origen: 'datos_cue.unidad' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoDGC': { origen: 'dgcs.codigo_dgc' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoDGCAjena': { origen: 'dgcs.codigo_dgc_ajena' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoCultivo': { origen: 'dgcs.codigo_cultivo' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.ProductoCosechado': { origen: 'actividad_dgcs.datos.productoCosechado' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.Superficie': { origen: 'actividad_dgcs.superficie_ha ?? dgcs.superficie_ha' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DGCs.Cubiertas.TipoCobertura': { origen: 'actividad_dgcs.datos.cubiertas[]' },
  'CUADERNO.ActividadesExplotacion.Cosecha.FinalidadCosecha.IdFinalidad': { origen: 'datos_cue.finalidades[]' },
  'CUADERNO.ActividadesExplotacion.Cosecha.GestionInsumos': { origen: 'datos_cue.gestionInsumos ?? false' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DestinoRestoVeg.IdDestinoRest': { origen: 'datos_cue.destinosResto[]' },
  'CUADERNO.ActividadesExplotacion.Cosecha.SemillasSiembra': { origen: 'datos_cue.semillasSiembra ?? false' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Plantas': { origen: 'datos_cue.plantas ?? false' },
  'CUADERNO.ActividadesExplotacion.Cosecha.SinCosechado': { origen: 'datos_cue.sinCosechado ?? false' },
  'CUADERNO.ActividadesExplotacion.Cosecha.DepositadoSuelo': { origen: 'datos_cue.depositadoSuelo ?? false' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.TipoMaquinariaUNE': { origen: 'datos_cue.maquinaria[].tipoMaquinariaUne' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.PotenciaMaquinaria': { origen: 'datos_cue.maquinaria[].potencia' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.UnidadesMedida': { origen: 'datos_cue.maquinaria[].unidadesMedida' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.TipoEnergia': { origen: 'datos_cue.maquinaria[].tipoEnergia' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.NumRepeticiones': { origen: 'datos_cue.maquinaria[].numRepeticiones' },
  'CUADERNO.ActividadesExplotacion.Cosecha.Maquinaria.Duracion': { origen: 'datos_cue.maquinaria[].duracion' },
  // ComercializacionVD (fase 2)
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.IdAjenaVenta': { origen: 'cue_partes.id_ajena' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Borrar': { origen: 'cue_partes.borrar' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.FechaInicio': { origen: 'actividades.performed_at' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.FechaFin': { origen: 'actividades.datos_cue.fechaFin ?? performed_at' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.ProductoVegetal': { origen: 'datos_cue.productoVegetal' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.TipoVenta': { origen: 'datos_cue.tipoVenta' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Cantidad': { origen: 'datos_cue.cantidad' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Unidad': { origen: 'datos_cue.unidad' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.NumFactura': { origen: 'datos_cue.numFactura' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.NumLote': { origen: 'datos_cue.numLote' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.NumRegDigital': { origen: 'datos_cue.numRegDigital' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.IdComprador': { origen: 'datos_cue.comprador.nif' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Nombre': { origen: 'datos_cue.comprador.nombre' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.PrimerApellido': { origen: 'datos_cue.comprador.primerApellido' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.SegundoApellido': { origen: 'datos_cue.comprador.segundoApellido' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.RazonSocial': { origen: 'datos_cue.comprador.razonSocial' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Direccion': { origen: 'datos_cue.comprador.direccion' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Provincia': { origen: 'datos_cue.comprador.provincia' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Municipio': { origen: 'datos_cue.comprador.municipio' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.CP': { origen: 'datos_cue.comprador.cp' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.Pais': { origen: 'datos_cue.comprador.pais' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.DGCs.CodigoDGC': { origen: 'dgcs.codigo_dgc' },
  'CUADERNO.ActividadesExplotacion.ComercializacionVD.DGCs.CodigoDGCAjena': { origen: 'dgcs.codigo_dgc_ajena' },
};

/** Secciones aún sin mapear; cada fase quita las suyas. Al final de la fase 5, vacía. */
export const SECCIONES_PENDIENTES: CueSeccion[] = CUE_SECCIONES.filter(
  (s) => !(['TratamFito', 'MedidaPreventivaCultural', 'Cosecha', 'ComercializacionVD'] as CueSeccion[]).includes(s),
);

const nodos = estructura as unknown as { path: string; group: boolean }[];

const seccionDe = (ruta: string): string | null => {
  const p = ruta.split('.');
  return p[1] === 'ActividadesExplotacion' || p[1] === 'DatosExplotacion' ? (p[2] ?? null) : null;
};

/** Campos oficiales (hojas) sin entrada en el mapa, fuera de las secciones pendientes. */
export function rutasSinMapear(mapa: Record<string, OrigenCampo>, pendientes: readonly string[]): string[] {
  const fuera = new Set(pendientes);
  return nodos
    .filter((n) => !n.group)
    .map((n) => n.path)
    .filter((r) => {
      const s = seccionDe(r);
      return !(s && fuera.has(s)) && !(r in mapa);
    });
}
