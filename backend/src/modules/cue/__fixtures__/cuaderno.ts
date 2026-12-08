// Datos de prueba: solo códigos inventados (el repo es público).

/** Ejemplo oficial de TratamFito (wiki v3.11.4) con datos inventados en los huecos. */
export function cuadernoTratamFitoValido() {
  return {
    CUADERNO: [
      {
        CAExplotacion: '01',
        IdTitular: '12345678Z',
        CodigoRea: 'ES999999999999',
        UnidadGestora: 'B99999999',
        ActividadesExplotacion: {
          TratamFito: [
            {
              IdAjenaTratamFito: 4012,
              FechaInicio: '28/04/2025',
              FechaFin: '28/04/2025',
              HoraTratamiento: '10:30:25',
              DGCs: [{ CodigoDGC: 464351, CodigoCultivo: 123456, Superficie: 1, EstadoFenologico: 1 }],
              ProblematicaFito: { Enfermedades: { TipoEnfermedad: [30] } },
              Justificaciones: [{ JustAct: 3 }],
              ProductosFito: [{ TipoProducto: 2, NumRegistro: 'ES-00001', Cantidad: 3, Unidad: 5 }],
              IdentificadorAplicador: [
                {
                  AplicadorEmpresa: { NumROPO: '0123456789AB' },
                  EquipoAplicador: {
                    AplicacionManual: false,
                    EquipoPropio: true,
                    IdEquipoAplicador: 'Maquinaria',
                    TipoMaquinariaUNE: '010101',
                    PotenciaMaquinaria: 2,
                    UnidadesMedida: 40,
                    TipoEnergia: 3,
                    NumRepeticiones: 1,
                    Duracion: 1,
                  },
                },
              ],
              AsesorValidacion: {
                NumROPO: '0123456789AB',
                Fecha: '27/04/2025',
                Validacion: true,
                Observaciones: 'Revisado',
                Confirmacion: true,
                Contrato: true,
              },
              Eficacia: 3,
              Observaciones: 'prueba',
            },
          ],
        },
      },
    ],
  };
}
