# Reglas entre campos del Cuaderno Único (CUE) — versión 3.11.4

Generado con `herramientas/extraer-reglas.js` a partir de las observaciones de `EstructuraCuadernoWS` que contienen alguna de estas expresiones: "nunca", "al menos", "obligatorio si", "obligatorio en caso", "obligatorio para", "obligatorio cuando", "no se puede", "no puede", "deben", "junto con". Revisado a mano. Cada fila de "Reglas" tiene su entrada en `backend/src/modules/cue/cue.rules.ts`; las reglas de una sección se implementan en la fase de esa sección.

Tipos: `exclusion` (nunca los dos), `al_menos_uno`, `condicional` (obligatorio según otro dato), `entre_secciones` (exige otra actividad) y `formato` (forma del grupo).

## Reglas (70)

Las filas con número 90 o más no salen del Excel: las devolvió el IUWS de integración y se añadieron a mano.

| Id | Ruta | Tipo | Observación del Excel |
|---|---|---|---|
| R-CambioCultivoDGC-01 | `CUADERNO.DatosExplotacion.CambioCultivoDGC.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-CambioCultivoDGC-03 | `CUADERNO.DatosExplotacion.CambioCultivoDGC.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-EnergiaUtilizada-01 | `CUADERNO.ActividadesExplotacion.EnergiaUtilizada.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-EnergiaUtilizada-02 | `CUADERNO.ActividadesExplotacion.EnergiaUtilizada.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-ActividadAgraria-01 | `CUADERNO.ActividadesExplotacion.ActividadAgraria.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-ActividadAgraria-02 | `CUADERNO.ActividadesExplotacion.ActividadAgraria.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-ActividadAgraria-04 | `CUADERNO.ActividadesExplotacion.ActividadAgraria.DGCs.DetalleActividad.IdDetalleActividadAgraria` | entre_secciones | Los valores 3, 29 y 30 deben ir acompañados de una actividad de pastoreo, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 1, 7 y 28 deben ir acompañados de una actividad de siembra/plantación, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 2, 4, 5, 6, 8, 9, 24 y 31 deben ir acompañados de una actividad de cosecha/recolección/siega, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 19 y 20 deben ir acompañados de una actividad de cubierta, cuya fechas de establecimiento de cubierta debe coincidir con la de inicio del detalle de actividad agraria. |
| R-TratamientosPostCosecha-01 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.ProblematicaFito` | al_menos_uno | Se debe indicar al menos unas de las problematicas |
| R-TratamientosPostCosecha-02 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.ProductosFito.NumRegistro` | condicional | Obligatorio para productos fitosanitarios |
| R-TratamientosPostCosecha-03 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.ProductosFito.MateriaActiva` | condicional | Obligatorio para tipo de producto Auntorización excepcional (4) |
| R-TratamientosPostCosecha-04 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.ProductosFito.Dosis` | exclusion | Se debe marcar Dosis o Cantidad, nunca ambas |
| R-TratamientosPostCosecha-06 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.IdentificadorAplicador.EquipoAplicador.NumROMA` | exclusion | Se indicará o NumROMA o NumREGANIP pero nunca ambos |
| R-TratamientosEdifInstalaciones-01 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.ProblematicaFito` | al_menos_uno | Se debe indicar al menos unas de las problematicas |
| R-TratamientosEdifInstalaciones-02 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.ProductosFito.NumRegistro` | condicional | Obligatorio para productos fitosanitarios |
| R-TratamientosEdifInstalaciones-03 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.ProductosFito.MateriaActiva` | condicional | Obligatorio para tipo de producto Auntorización excepcional (4) |
| R-TratamientosEdifInstalaciones-04 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.ProductosFito.Dosis` | exclusion | Se debe marcar Dosis o Cantidad, nunca ambas |
| R-TratamientosEdifInstalaciones-06 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.IdentificadorAplicador.EquipoAplicador.NumROMA` | exclusion | Se indicará o NumROMA o NumREGANIP pero nunca ambos |
| R-SiembraPlantacion-01 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.FechaInundacion` | condicional | Obligatorio cuando el producto sea arroz (80) |
| R-SiembraPlantacion-02 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-SiembraPlantacion-03 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-SiembraPlantacion-05 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-SiembraPlantacion-06 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.MarcoPlantacion` | condicional | Obligatorio si se marca plantación |
| R-SiembraPlantacion-08 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.UnidadesRemolacha` | condicional | Obligatorio cuando el producto sea remolacha (82) |
| R-UsoSemillaTratada-01 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.NumeroLote` | condicional | Obligatorio si Tratamiento es la opción a. o b. |
| R-UsoSemillaTratada-02 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.ProductosFito` | condicional | Obligatorio en caso de Tratamiento 2 ó 3 |
| R-UsoSemillaTratada-03 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.ProductosFito.NumRegistro` | condicional | Obligatorio para productos fitosanitarios |
| R-UsoSemillaTratada-04 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.ProductosFito.MateriaActiva` | condicional | Obligatorio para tipo de producto Auntorización excepcional (4) |
| R-UsoSemillaTratada-05 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-UsoSemillaTratada-06 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-UsoSemillaTratada-08 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.Eficacia` | condicional | Catálogo Eficacia del tratamiento. Obligatorio en caso de Tipo de tratamiento = 2 ó 3 |
| R-Cosecha-01 | `CUADERNO.ActividadesExplotacion.Cosecha.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-Cosecha-02 | `CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Cosecha-04 | `CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-Cosecha-05 | `CUADERNO.ActividadesExplotacion.Cosecha.DGCs.Cubiertas` | exclusion | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |
| R-TratamFito-01 | `CUADERNO.ActividadesExplotacion.TratamFito.FechaSeca` | condicional | Obligatorio para producto arroz (80) |
| R-TratamFito-02 | `CUADERNO.ActividadesExplotacion.TratamFito.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-TratamFito-03 | `CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-TratamFito-05 | `CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-TratamFito-06 | `CUADERNO.ActividadesExplotacion.TratamFito.DGCs.Cubiertas` | exclusion | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |
| R-TratamFito-07 | `CUADERNO.ActividadesExplotacion.TratamFito.ProblematicaFito` | al_menos_uno | Se debe indicar al menos una de las problematicas |
| R-TratamFito-08 | `CUADERNO.ActividadesExplotacion.TratamFito.OtrasActuacionesFito` | al_menos_uno | Se debe indicar al menos una "otra actuacion fitosanitaria" o un producto |
| R-TratamFito-10 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.NumRegistro` | condicional | Obligatorio para productos fitosanitarios |
| R-TratamFito-11 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.MateriaActivaFormulado.MateriaActiva` | condicional | Obligatorio para tipo de producto Auntorización excepcional (4) |
| R-TratamFito-12 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Dosis` | exclusion | Se debe marcar Dosis o Cantidad, nunca ambas |
| R-TratamFito-90 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Unidad` | condicional | (IUWS, 10/12/2026) Con Cantidad, Unidad solo 4, 5, 11, 25, 26 o 27 |
| R-TratamFito-14 | `CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.NumROMA` | exclusion | Se indicará o NumROMA o NumREGANIP pero nunca ambos |
| R-Fertilizacion-01 | `CUADERNO.ActividadesExplotacion.Fertilizacion.MaterialFertilizante` | condicional | Obligatorio en caso de que no se indique la buena práctica de abonado en verde |
| R-Fertilizacion-03 | `CUADERNO.ActividadesExplotacion.Fertilizacion.EquipoAplicador.NumROMA` | exclusion | Se indicará o NumROMA o NumREGFER pero nunca ambos |
| R-Fertilizacion-05 | `CUADERNO.ActividadesExplotacion.Fertilizacion.Fertirrigacion` | condicional | Obligatorio si: - Sistema de explotación: Regadío y/o - Buenas prácticas fertilizantes: 4, 11 o 12 y/o Método de aplicación de fertilizante: 5 o 6 |
| R-Fertilizacion-06 | `CUADERNO.ActividadesExplotacion.Fertilizacion.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-Fertilizacion-07 | `CUADERNO.ActividadesExplotacion.Fertilizacion.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Fertilizacion-09 | `CUADERNO.ActividadesExplotacion.Fertilizacion.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-PlanAbonado-01 | `CUADERNO.ActividadesExplotacion.PlanAbonado.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-PlanAbonado-02 | `CUADERNO.ActividadesExplotacion.PlanAbonado.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-PlanAbonado-04 | `CUADERNO.ActividadesExplotacion.PlanAbonado.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-ComercializacionVD-01 | `CUADERNO.ActividadesExplotacion.ComercializacionVD.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-ComercializacionVD-02 | `CUADERNO.ActividadesExplotacion.ComercializacionVD.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Analitica-01 | `CUADERNO.ActividadesExplotacion.Analitica.DGCs` | formato | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |
| R-Analitica-02 | `CUADERNO.ActividadesExplotacion.Analitica.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Analitica-04 | `CUADERNO.ActividadesExplotacion.Analitica.DGCs.CodigoCultivo` | condicional | Indicar junto con DGC |
| R-Pastoreo-01 | `CUADERNO.ActividadesExplotacion.Pastoreo.AnimalesTerceros` | al_menos_uno | No puede indicarse No a la vez en animales terceros y propios |
| R-Pastoreo-03 | `CUADERNO.ActividadesExplotacion.Pastoreo.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Pastoreo-05 | `CUADERNO.ActividadesExplotacion.Pastoreo.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-Pastoreo-06 | `CUADERNO.ActividadesExplotacion.Pastoreo.DGCs.Cubiertas` | exclusion | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |
| R-DatosCubierta-01 | `CUADERNO.ActividadesExplotacion.DatosCubierta.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-DatosCubierta-03 | `CUADERNO.ActividadesExplotacion.DatosCubierta.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-LaboresCulturales-01 | `CUADERNO.ActividadesExplotacion.LaboresCulturales.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-LaboresCulturales-03 | `CUADERNO.ActividadesExplotacion.LaboresCulturales.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |
| R-Riego-01 | `CUADERNO.ActividadesExplotacion.Riego.DGCs.CodigoDGC` | exclusion | Indicar código de la DGC o DGCAjena, pero nunca ambos |
| R-Riego-03 | `CUADERNO.ActividadesExplotacion.Riego.DGCs.CodigoCultivo` | condicional | Indicar junto con CodigoDGC |

## Descartadas (26)

| Id | Ruta | Motivo |
|---|---|---|
| R-CambioCultivoDGC-02 | `CUADERNO.DatosExplotacion.CambioCultivoDGC.CodigoDGCAjena` | Misma regla que R-CambioCultivoDGC-01 (la observación se repite en el otro campo de la pareja) |
| R-EnergiaUtilizada-03 | `CUADERNO.ActividadesExplotacion.EnergiaUtilizada.DGCs.CodigoDGCAjena` | Misma regla que R-EnergiaUtilizada-02 (la observación se repite en el otro campo de la pareja) |
| R-ActividadAgraria-03 | `CUADERNO.ActividadesExplotacion.ActividadAgraria.DGCs.CodigoDGCAjena` | Misma regla que R-ActividadAgraria-02 (la observación se repite en el otro campo de la pareja) |
| R-TratamientosPostCosecha-05 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.ProductosFito.Cantidad` | Misma regla que R-TratamientosPostCosecha-04 (la observación se repite en el otro campo de la pareja) |
| R-TratamientosPostCosecha-07 | `CUADERNO.ActividadesExplotacion.TratamientosPostCosecha.IdentificadorAplicador.EquipoAplicador.NumREGANIP` | Misma regla que R-TratamientosPostCosecha-06 (la observación se repite en el otro campo de la pareja) |
| R-TratamientosEdifInstalaciones-05 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.ProductosFito.Cantidad` | Misma regla que R-TratamientosEdifInstalaciones-04 (la observación se repite en el otro campo de la pareja) |
| R-TratamientosEdifInstalaciones-07 | `CUADERNO.ActividadesExplotacion.TratamientosEdifInstalaciones.IdentificadorAplicador.EquipoAplicador.NumREGANIP` | Misma regla que R-TratamientosEdifInstalaciones-06 (la observación se repite en el otro campo de la pareja) |
| R-SiembraPlantacion-04 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.DGCs.CodigoDGCAjena` | Misma regla que R-SiembraPlantacion-03 (la observación se repite en el otro campo de la pareja) |
| R-SiembraPlantacion-07 | `CUADERNO.ActividadesExplotacion.SiembraPlantacion.DensidadPlantacion` | Misma regla que R-SiembraPlantacion-06 (la observación se repite en el otro campo de la pareja) |
| R-UsoSemillaTratada-07 | `CUADERNO.ActividadesExplotacion.UsoSemillaTratada.DGCs.CodigoDGCAjena` | Misma regla que R-UsoSemillaTratada-06 (la observación se repite en el otro campo de la pareja) |
| R-Cosecha-03 | `CUADERNO.ActividadesExplotacion.Cosecha.DGCs.CodigoDGCAjena` | Misma regla que R-Cosecha-02 (la observación se repite en el otro campo de la pareja) |
| R-TratamFito-04 | `CUADERNO.ActividadesExplotacion.TratamFito.DGCs.CodigoDGCAjena` | Misma regla que R-TratamFito-03 (la observación se repite en el otro campo de la pareja) |
| R-TratamFito-09 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito` | Misma regla que R-TratamFito-08 (la observación se repite en el otro campo de la pareja) |
| R-TratamFito-13 | `CUADERNO.ActividadesExplotacion.TratamFito.ProductosFito.Cantidad` | Misma regla que R-TratamFito-12 (la observación se repite en el otro campo de la pareja) |
| R-TratamFito-15 | `CUADERNO.ActividadesExplotacion.TratamFito.IdentificadorAplicador.EquipoAplicador.NumREGANIP` | Misma regla que R-TratamFito-14 (la observación se repite en el otro campo de la pareja) |
| R-Fertilizacion-02 | `CUADERNO.ActividadesExplotacion.Fertilizacion.AplicacionMaterialFertilizante` | Misma regla que R-Fertilizacion-01 (la observación se repite en el otro campo de la pareja) |
| R-Fertilizacion-04 | `CUADERNO.ActividadesExplotacion.Fertilizacion.EquipoAplicador.NumREGFER` | Misma regla que R-Fertilizacion-03 (la observación se repite en el otro campo de la pareja) |
| R-Fertilizacion-08 | `CUADERNO.ActividadesExplotacion.Fertilizacion.DGCs.CodigoDGCAjena` | Misma regla que R-Fertilizacion-07 (la observación se repite en el otro campo de la pareja) |
| R-PlanAbonado-03 | `CUADERNO.ActividadesExplotacion.PlanAbonado.DGCs.CodigoDGCAjena` | Misma regla que R-PlanAbonado-02 (la observación se repite en el otro campo de la pareja) |
| R-ComercializacionVD-03 | `CUADERNO.ActividadesExplotacion.ComercializacionVD.DGCs.CodigoDGCAjena` | Misma regla que R-ComercializacionVD-02 (la observación se repite en el otro campo de la pareja) |
| R-Analitica-03 | `CUADERNO.ActividadesExplotacion.Analitica.DGCs.CodigoDGCAjena` | Misma regla que R-Analitica-02 (la observación se repite en el otro campo de la pareja) |
| R-Pastoreo-02 | `CUADERNO.ActividadesExplotacion.Pastoreo.AnimalesPropios` | Misma regla que R-Pastoreo-01 (la observación se repite en el otro campo de la pareja) |
| R-Pastoreo-04 | `CUADERNO.ActividadesExplotacion.Pastoreo.DGCs.CodigoDGCAjena` | Misma regla que R-Pastoreo-03 (la observación se repite en el otro campo de la pareja) |
| R-DatosCubierta-02 | `CUADERNO.ActividadesExplotacion.DatosCubierta.DGCs.CodigoDGCAjena` | Misma regla que R-DatosCubierta-01 (la observación se repite en el otro campo de la pareja) |
| R-LaboresCulturales-02 | `CUADERNO.ActividadesExplotacion.LaboresCulturales.DGCs.CodigoDGCAjena` | Misma regla que R-LaboresCulturales-01 (la observación se repite en el otro campo de la pareja) |
| R-Riego-02 | `CUADERNO.ActividadesExplotacion.Riego.DGCs.CodigoDGCAjena` | Misma regla que R-Riego-01 (la observación se repite en el otro campo de la pareja) |
