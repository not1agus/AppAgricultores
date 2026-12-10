# Campos del Cuaderno Único (CUE) — versión 3.11.4

Generado a partir de la hoja `EstructuraCuadernoWS` de `BdcSix-DS-DisenoCUE_descriptor.xlsx` (Anexo VI, Interfaz Único Común v4.10, FEGA) y contrastado con `BdcSix-DS-DisenoCUE_3.11.4.schema.json`. No editar a mano: es la referencia contra la que se comprueba que la app cubre todo.

Columnas: **Oblig.** `*` obligatorio, `1`/`1..n` grupo obligatorio, `0..1`/`0..n` grupo opcional, vacío opcional. **Nota** `solo Excel` = el campo no está en el esquema JSON; `oblig. distinta` = Excel y esquema no coinciden.

## Cabecera del cuaderno (por explotación)

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones |
|---|---|---|---|---|---|
| CodigoSIEX |  | string(14) |  | Código en SIEX de la explotación. |  |
| CAExplotacion | * | string(2) | Validar contra la lista de valores | Codigo de Organismo pagador en la que está inscrita la explotación | Validar contra Código de Orgnismo Pagador. |
| IdTitular | * | string(20) |  | Identificador (CIF, NIE, CIF) del titular de la explotación |  |
| IdCuaderno |  | number(8) | 99999999 | Identificador del cuaderno |  |
| UnidadGestora | * | string(20) |  | Identificador (CIF, NIE, CIF) de la Unidad gestora o NIF del productor particular |  |
| CodigoRea | * | string(14) | ES999999999999 | Código en REA de la explotación | Código de explotación asignado en el registro de explotaciones de la C.A. |

## Datos de explotación › MedidaPreventivaCultural

Valoración del cumplimiento de la GIP (Gestión integrada de plagas) Ocurrencia: `0..n`. Campos: 1, obligatorios: 1.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdMedidaPreventCultural | * | number(2) | Validar contra catálogo | Medida preventiva o cultural para la valoración del cumplimiento de la GIP | Catálogo de Medida preventiva/cultural |  |

## Datos de explotación › AltaDGC

 Ocurrencia: `0..n`. Campos: 20, obligatorios: 13.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| CodigoDGCAjena | * | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la DGC |  |  |
| ReferenciaCatastral |  | string(20) |  | Referencia catastral de la PARCELA |  |  |
| Provincia | * | string(2) | Validar contra la lista de valores | Código de la provincia de la referencia SIGPAC del recinto | Provincias segúnSIGPAC (no INE) |  |
| Municipio | * | string(3) | Validar contra el catálogo | Código del municipio de la referencia SIGPAC del recinto | Municipios según SIGPAC (no INE) |  |
| Agregado | * | number(3) | 999 | Agregado de la DGC |  |  |
| Zona | * | number(3) | 999 | Zona de la DGC |  |  |
| Poligono | * | number(3) | 999 | Polígono de la DGC |  |  |
| Parcela | * | number(5) | 99999 | Parcela de la DGC |  |  |
| Recinto | * | number(5) | 99999 | Recinto de la DGC |  |  |
| Orden |  | number(2) | 99 | Orden |  |  |
| Superficie |  | number(8,2) | 999999.99 | Indica la superficie de la DGC en hectáreas con dos decimales | Hace referencia a la superficie sembrada |  |
| FechaAltaSuperficie |  | date | dd/mm/yyyy |  |  |  |
| FechaBajaSuperficie |  | date | dd/mm/yyyy |  |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha para cálculo de la DGC |  |  |
| FechaFin |  | date | dd/mm/yyyy |  |  |  |
| Cultivo | * | number(4) | Validar contra el catálogo | Código del producto |  |  |
| Variedad | * | number(4) | Validar contra el catálogo | Código de la variedad / especie / tipo utilizado en este cultivo |  |  |
| SistemaExplotacion | * | string(1) | S o R |  | Indica si el sistema de explotación es de secano o regadío |  |
| SistCultivo | * | number(2) | Validar contra la lista de valores | Indica el sistema de cultivo | LV-170 Sistema de Cultivo |  |

## Datos de explotación › CambioCultivoDGC

 Ocurrencia: `0..n`. Campos: 9, obligatorios: 5.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha para cálculo de la DGC |  |  |
| FechaFin |  | date | dd/mm/yyyy |  |  |  |
| Cultivo | * | number(4) | Validar contra el catálogo | Código del producto | Catálogo de Producto |  |
| Variedad | * | number(4) | Validar contra el catálogo | Código de la variedad / especie / tipo utilizado en este cultivo | Catálogo de Variedad |  |
| SistemaExplotacion | * | string(1) | S o R |  | Indica si el sistema de explotación es de secano o regadío |  |
| SistCultivo | * | number(2) | Validar contra la lista de valores | Indica el sistema de cultivo | LV-170 Sistema de Cultivo |  |

## Actividades › EnergiaUtilizada

 Ocurrencia: `0..n`. Campos: 10, obligatorios: 1.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaEnergia | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| FechaInicio |  | date | dd/mm/yyyy |  |  |  |
| FechaFin |  | date | dd/mm/yyyy |  |  |  |
| Cultivo |  | number(4) | Validar conra el catálogo | Código de cultivo | Catálogo de cultivos |  |
| TipoEnergia |  | number(3) | 9 | Catálogo de detalles de tipos de energia |  |  |
| Cantidad |  | number(8,2) | 9 |  |  |  |
| Unidad |  | number(3) | 9 | Catálogo de unidades |  |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad | solo Excel |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |

## Actividades › ActividadAgraria

 Ocurrencia: `0..n`. Campos: 12, obligatorios: 6.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| **DGCs** | 1 |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad | solo Excel |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.Cultivo | * | number(4) | Validar contra el catálogo | Código del producto | Catálogo de Producto | solo Excel |
| DGCs.Variedad | * | number(4) | Validar contra el catálogo | Código de la variedad / especie / tipo utilizado en este cultivo | Catálogo de Variedad | solo Excel |
| **DGCs.DetalleActividad** | 0..n |  |  |  |  | solo Excel |
| DGCs.DetalleActividad.IdDetalleActividadAgraria | * | number(2) | Validar contra el catálogo | Catálogo de detalles de actividad agraria | Los valores 3, 29 y 30 deben ir acompañados de una actividad de pastoreo, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 1, 7 y 28 deben ir acompañados de una actividad de siembra/plantación, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 2, 4, 5, 6, 8, 9, 24 y 31 deben ir acompañados de una actividad de cosecha/recolección/siega, cuyas fechas de inicio y fin deben coincidir con las del detalle de actividad agraria. Los valores 19 y 20 deben ir acompañados de una actividad de cubierta, cuya fechas de establecimiento de cubierta debe coincidir con la de inicio del detalle de actividad agraria. | solo Excel |
| DGCs.DetalleActividad.IdAjenaDetalleActividad | * | number(10) | 9999999999 | Identificador de la actividad en origen |  | solo Excel |
| DGCs.DetalleActividad.Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  | solo Excel |
| DGCs.DetalleActividad.FechaInicio | * | date | dd/mm/yyyy | Fecha en la que se inicia la actividad |  | solo Excel |
| DGCs.DetalleActividad.PotenciaMaquinaria |  | number(8,2) |  | Potencia maquinaria |  | solo Excel |
| DGCs.DetalleActividad.UnidadesMedida |  | number(2) |  | Unidades de medida |  | solo Excel |
| DGCs.DetalleActividad.HorasUtilizacion |  | number(8,2) |  | Horas utilización maquinaria |  | solo Excel |
| DGCs.DetalleActividad.FechaFin | * | date | dd/mm/yyyy | Fecha en la que se finaliza la actividad |  | solo Excel |

## Actividades › TratamientosPostCosecha

Tratamiento post-cosecha (en producto vegetal) Ocurrencia: `0..n`. Campos: 25, obligatorios: 11.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaTratamPostco | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| FechaActuacion | * | date | dd/mm/yyyy | Fecha en la que se realiza el tratamiento del producto vegetal post cosecha |  |  |
| ProductoVegetal | * | number(4) | Validar contra el catálogo | Código del producto vegetal | Catálogo de Productos vegetales |  |
| Cantidad | * | number(8,2) | 999999.99 | Peso en kilos del producto vegetal tratado post cosecha |  |  |
| **ProblematicaFito** | 1 |  |  | Problemática fitosanitaria | Se debe indicar al menos unas de las problematicas |  |
| **ProblematicaFito.Enfermedades** | 0..1 |  |  | Enfermedades |  |  |
| **ProblematicaFito.Enfermedades.TipoEnfermedad** | 0..n | number(3) | Validar contra catálogo | Tipo de enfermedad como problemática fitosanitaria identificada en la cosecha | Catálogo de Enfermedades |  |
| **ProblematicaFito.ArtropodosGasteropodos** | 0..1 |  |  | Plagas |  |  |
| **ProblematicaFito.ArtropodosGasteropodos.TipoPlaga** | 0..n | number(3) | Validar contra catálogo | Tipo de plaga como problemática fitosanitaria identificada en la cosecha | Catálogo de Plagas |  |
| **ProblematicaFito.ReguladoresOtros** | 0..1 |  |  | Reguladores, Bioestiumuladores y otros |  |  |
| **ProblematicaFito.ReguladoresOtros.TipoRegulador** | 0..n | number(3) | Validar contra catálogo | Tipo de regulador de crecimiento, rodenticidas y otros | Catálogo de Reguladores del crecimiento y otros |  |
| **Justificaciones** | 1..n |  |  |  |  |  |
| Justificaciones.JustAct | * | number(1) | Validar contra catálogo | Motivo por el que se realiza la aplicación fitosanitaria | Catálogo de Justificación de la Actuación |  |
| **ProductosFito** | 1..n |  |  | Productos fitosanitarios |  |  |
| ProductosFito.TipoProducto | * | number(1) | Vaidar contra catálogo | Tipo de producto | Catálogo de tipos de producto |  |
| ProductosFito.NumRegistro |  | string(10) |  | Número de Registro del producto fitosanitario | Obligatorio para productos fitosanitarios |  |
| ProductosFito.MateriaActiva |  | number (5) | 99999 | Autorización excepcional | Obligatorio para tipo de producto Auntorización excepcional (4) |  |
| ProductosFito.Dosis |  | number(8,3) |  | Dosis del producto sanitario aplicado | Se debe marcar Dosis o Cantidad, nunca ambas | solo Excel |
| ProductosFito.Cantidad | * | number(8,2) | 999999.99 | Volumen o peso del producto fitosanitario aplicado | Se debe marcar Cantidad o Dosis, nunca ambas |  |
| ProductosFito.Unidad | * | number(2) | Validar contra catálogo | Unidad del producto fitosanitario aplicado | Catálogo de Unidades de Medida |  |
| **IdentificadorAplicador** | 1..n |  |  |  |  |  |
| **IdentificadorAplicador.AplicadorEmpresa** | 1 |  |  | Aplicador o empresa de tratamientos a terceros |  |  |
| IdentificadorAplicador.AplicadorEmpresa.NumROPO | * | string(14) |  | Número de inscripción en el Registro Oficial de Productores y Operadores (ROPO) de la persona encargada de realizar la aplicación del tratamiento fitosanitario |  |  |
| **IdentificadorAplicador.EquipoAplicador** | 1 |  |  | Equipo Aplicador | Se debe indicar NumRoma, NumREGANIP o IdEquipoAplicador, pero numca ambas a la vez |  |
| IdentificadorAplicador.EquipoAplicador.NumROMA |  | string(12) |  | Número de inscripción en el Registro Oficial de Maquinaria Agrícola (ROMA) | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.NumREGANIP |  | string(12) |  | Número de incripción en REGANIP | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.EquipoPropio |  | boolean | true,false | Indica que el equipo aplicador es Propio. En caso contrario será Ajeno (valor por defecto) |  |  |
| IdentificadorAplicador.EquipoAplicador.IdEquipoAplicador |  | string(50) |  | Equipo aplicador no inscribible en ROMA / REGANIP | Equipo o maquinaria utilizado en la aplicación del tratamiento fitosanitario no isncribible en ROMA y REGANIP |  |
| **AsesorValidacion** | 0..1 |  |  | Asesor de la validación | Identificación de las personas físicas o jurídicas que intervienen en el asesoramiento del tratamiento fitosanitario |  |
| AsesorValidacion.NumROPO | * | string(14) |  | Código ROPO del asesor de la validación |  |  |
| AsesorValidacion.Fecha |  | date | dd/mm/yyyy | Fecha de la validación |  |  |
| AsesorValidacion.Validacion |  | boolean | true,false | Validación del tratamiento |  |  |
| AsesorValidacion.Observaciones |  | string(200) |  | Observaciones al asesoramiento |  |  |
| AsesorValidacion.Confirmacion |  | boolean | true,false | Check de confirmación o firma electrónica de la validación |  |  |
| AsesorValidacion.Contrato |  | boolean | true,false | Indica si existe contrato de asesoramiento para el tratamiento fitosanitario |  |  |
| Eficacia | * | number(1) | Validar contra catálogo | Evaluación del tratamiento fitosanitario post cosecha | Catálogo de Eficacia del tratamiento |  |
| Observaciones |  | string(150) |  | Observaciones: anotaciones respecto al tratamiento fitosanitario post cosecha |  |  |

## Actividades › TratamientosEdifInstalaciones

Registro de los tratamientos en las edificaciones e instalaciones Ocurrencia: `0..n`. Campos: 26, obligatorios: 9.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaTratamEdif | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| **Edificaciones** | 1..n |  |  |  |  |  |
| Edificaciones.IdEdificacion | * | number(10) |  | Identificador de la edificación |  |  |
| Edificaciones.Volumen |  | number(8,2) | 999999.99 | Volumen tratado en m3 | Rellenar en caso de que no se haya tratado el total del volumen del edificio |  |
| Edificaciones.Unidad |  | number(2) |  | m3 o m2 |  |  |
| FechaActuacion | * | date | dd/mm/yyyy | Fecha de realización del tratamiento en la instalación |  |  |
| **ProblematicaFito** | 1 |  |  | Problemática fitosanitaria | Se debe indicar al menos unas de las problematicas |  |
| **ProblematicaFito.Enfermedades** | 0..1 |  |  | Enfermedades |  |  |
| **ProblematicaFito.Enfermedades.TipoEnfermedad** | 0..n | number(3) | Validar contra catálogo | Tipo de enfermedad como problemática fitosanitaria identificada en la cosecha | Catálogo de Enfermedades |  |
| **ProblematicaFito.ArtropodosGasteropodos** | 0..1 |  |  | Artropodos y gateropodos |  |  |
| **ProblematicaFito.ArtropodosGasteropodos.TipoPlaga** | 0..n | number(3) | Validar contra catálogo | Tipo de plaga como problemática fitosanitaria identificada en la cosecha | Catálogo de Plagas |  |
| **Justificaciones** | 1..n |  |  |  |  |  |
| Justificaciones.JustAct | * | number(1) | Validar contra catálogo | Motivo por el que se realiza la aplicación fitosanitaria | Catálogo de Justificación de la Actuación |  |
| **ProductosFito** | 1..n |  |  | Detalle de los productos fitosanitarios usados en el tratamiento |  |  |
| ProductosFito.TipoProducto | * | number(1) | Validar contra catálogo | Tipo de producto | Catálogo de tipos de producto |  |
| ProductosFito.NumRegistro |  | string(10) |  | Número de Registro del producto fitosanitario | Obligatorio para productos fitosanitarios |  |
| ProductosFito.MateriaActiva |  | number (5) | 99999 | Autorizaciones excepcionales | Obligatorio para tipo de producto Auntorización excepcional (4) |  |
| ProductosFito.Dosis |  | number(8,3) |  | Dosis del producto sanitario aplicado | Se debe marcar Dosis o Cantidad, nunca ambas |  |
| ProductosFito.Cantidad |  | number(8,2) | 999999.99 | Volumen o peso del producto fitosanitario aplicado | Se debe marcar Cantidad o Dosis, nunca ambas |  |
| ProductosFito.Unidad | * | number(2) | Validar contra catálogo | Unidad del producto fitosanitario aplicado | Catálogo de Unidades de Medida |  |
| **IdentificadorAplicador** | 1..n |  |  |  |  |  |
| **IdentificadorAplicador.AplicadorEmpresa** | 1 |  |  | Aplicador o empresa de tratamientos a terceros |  |  |
| IdentificadorAplicador.AplicadorEmpresa.NumROPO | * | string(14) |  | Número de inscripción en el Registro Oficial de Productores y Operadores (ROPO) de la persona encargada de realizar la aplicación del tratamiento fitosanitario |  |  |
| **IdentificadorAplicador.EquipoAplicador** | 1 |  |  | Equipo Aplicador | Se debe indicar NumRoma, NumREGANIP o IdEquipoAplicador, pero numca ambas a la vez |  |
| IdentificadorAplicador.EquipoAplicador.NumROMA |  | string(12) |  | Número de inscripción en el Registro Oficial de Maquinaria Agrícola (ROMA) | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.NumREGANIP |  | string(12) |  | Número de incripción en REGANIP | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.EquipoPropio |  | boolean | true,false | Indica que el equipo aplicador es Propio. En caso contrario será Ajeno (valor por defecto) |  |  |
| IdentificadorAplicador.EquipoAplicador.IdEquipoAplicador |  | string(50) |  | Equipo aplicador no inscribible en ROMA / REGANIP | Equipo o maquinaria utilizado en la aplicación del tratamiento fitosanitario no isncribible en ROMA y REGANIP |  |
| **AsesorValidacion** | 0..1 |  |  | Asesor de la validación | Identificación de las personas físicas o jurídicas que intervienen en el asesoramiento del tratamiento fitosanitario |  |
| AsesorValidacion.NumROPO | * | string(14) |  | Código ROPO del asesor de la validación |  |  |
| AsesorValidacion.Fecha |  | date | dd/mm/yyyy | Fecha de la validación |  |  |
| AsesorValidacion.Validacion |  | boolean | true,false | Validación del tratamiento |  |  |
| AsesorValidacion.Observaciones |  | string(200) |  | Observaciones al asesoramiento |  |  |
| AsesorValidacion.Confirmacion |  | boolean | true,false | Check de confirmación o firma electrónica de la validación |  |  |
| AsesorValidacion.Contrato |  | boolean | true,false | Indica si existe contrato de asesoramiento para el tratamiento fitosanitario |  |  |
| Eficacia | * | number(1) | Validar contra catálogo | Evaluación del tratamiento fitosanitario en la edificación o instalación | Catálogo de Eficacia del tratamiento |  |
| Observaciones |  | string(150) |  | Observaciones: anotaciones respecto al tratamiento fitosanitario aplicado en la edificación o instalación |  |  |

## Actividades › SiembraPlantacion

 Ocurrencia: `0..n`. Campos: 28, obligatorios: 13.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaSiembraPlant | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| SiembraPlantacion | * | number(1) |  | 1 Siembra 0 Plantación |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha de inicio de siembra/plantación |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha de fin de siembra/plantación |  |  |
| SiembraDirecta |  | boolean |  | Indicador de siembra directa |  |  |
| DosisSiembra |  | number(8,2) |  | Dosis de siembra |  |  |
| UnidadDosisSiembra |  | number(3) |  | Unbidad de la dosis de siembra | Catálogo de unidades | solo Excel |
| FechaInundacion |  | date | dd/mm/yyyy | Fecha de inundación | Obligatorio cuando el producto sea arroz (80) |  |
| MaterialTratado | * | boolean |  |  |  |  |
| MaterialAdquirido | * | boolean |  |  |  |  |
| FechaAdquisicion | * | date | dd/mm/yyyy |  |  |  |
| NumLote |  | string(50) |  |  |  |  |
| Resiembra |  | boolean |  |  |  |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.SuperficieCultivada |  | number(8,2) | 999999,99 | Superficie sembrada o plantada en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario tras la implantación del cultivo |  |
| Cantidad |  | number(8,2) | 99999.99 | Cantidad (kg de semilla) |  | oblig. distinta (excel=false esquema=true) |
| MarcoPlantacion |  | string(20) |  | Marco de plantación | Obligatorio si se marca plantación |  |
| DensidadPlantacion |  | number(6,2) | 9999999.9900000002 | Densidad de plantación (nº plantas/ha) | Obligatorio si se marca plantación |  |
| UnidadesRemolacha |  | number(8,2) | 999999,99 | Unidades de siembra de remolacha | Obligatorio cuando el producto sea remolacha (82) |  |
| **Maquinaria** | 0..n |  |  |  |  |  |
| Maquinaria.TipoMaquinariaUNE | * | string(12) | Validar contra catálogo |  |  | oblig. distinta (excel=true esquema=false) |
| Maquinaria.PotenciaMaquinaria | * | number(8,2) |  |  |  | oblig. distinta (excel=true esquema=false) |
| Maquinaria.UnidadesMedida | * | number(2) | Validar contra catálogo |  |  | oblig. distinta (excel=true esquema=false) |
| Maquinaria.TipoEnergia | * | number(2) | Validar contra catálogo |  |  | oblig. distinta (excel=true esquema=false) |
| Maquinaria.NumRepeticiones | * | number(3) |  |  |  | oblig. distinta (excel=true esquema=false) |
| Maquinaria.Duracion | * | number(8,2) |  |  |  | oblig. distinta (excel=true esquema=false) |

## Actividades › UsoSemillaTratada

Uso de semilla tratada Ocurrencia: `0..n`. Campos: 18, obligatorios: 8.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaSemillaTrat | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| IdAjenaSiembraPlant |  | number(10) | 9999999999 | Identificador de la actividad de siembra en origen |  | solo Excel |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| Tratamiento | * | number(1) | Validar contra catálogo | Tipo de Tratamiento de semilla | Catálogo de tipos de tratamiento de semilla |  |
| Fecha | * | date | dd/mm/yyyy | Fecha de adquisición o tratamiento de la semilla |  |  |
| Producto | * | number(4) | Validar contra el catálogo | Código del producto | Catálogo de Producto (Cultivo) |  |
| NumeroLote |  | string(10) |  | Número de lote de la semilla adquirida | Obligatorio si Tratamiento es la opción a. o b. |  |
| Cantidad | * | number(8,2) | 999999.99 | Cantidad de la semilla adquirida o tratada en kilogramos |  |  |
| **ProductosFito** | 0..n |  |  | Productos fitosanitarios | Obligatorio en caso de Tratamiento 2 ó 3 |  |
| ProductosFito.TipoProducto | * | number(1) | Validar contra catálogo | Tipo de producto | Catálogo de tipos de producto |  |
| ProductosFito.NumRegistro |  | string(10) |  | Número de Registro del producto fitosanitario | Obligatorio para productos fitosanitarios |  |
| ProductosFito.MateriaActiva |  | number (5) | 99999 | Autorizaciones excepcionales | Obligatorio para tipo de producto Auntorización excepcional (4) |  |
| ProductosFito.Cantidad | * | number(8,2) | 999999.99 | Volumen o peso del producto fitosanitario aplicado |  |  |
| ProductosFito.Unidad | * | number(2) | Validar contra catálogo | Unidad del producto fitosanitario aplicado | Catálogo de Unidades de Medida |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad | solo Excel |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.Superficie |  | number(8,2) | 999999.99 | Superficie sembrada en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario tras la implantación del cultivo | solo Excel |
| Eficacia |  | number(1) | Validar contra catálogo | Eficacia del tratamiento fitosanitario en la semilla | Catálogo Eficacia del tratamiento. Obligatorio en caso de Tipo de tratamiento = 2 ó 3 | oblig. distinta (excel=false esquema=true) |
| Observaciones |  | string(150) |  | Observaciones: anotaciones que el usuario considera oportunas respecto al tratamiento fitosanitario de la semilla |  |  |

## Actividades › Cosecha

Datos de cosecha Ocurrencia: `0..n`. Campos: 26, obligatorios: 18.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaCosecha | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| CosechaSiega | * | number(1) | 1 | Indica si es cosecha/recolección (1) o Siega (0) |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha de inicio de cosecha/recolección/siega |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha de fin de cosecha/recolección/siega |  |  |
| Cantidad |  | number(8,2) | 999999,99 | Cantidad cosechada |  |  |
| Unidad |  | number(2) |  | Unidad de la cantidad |  |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.ProductoCosechado |  | number(4) |  | Producto vegetal | Catálogo de Producto vegetal |  |
| DGCs.Superficie |  | number(8,2) | 999999,99 | Superficie cosechada en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario tras la implantación del cultivo |  |
| **DGCs.Cubiertas** | 0..n |  |  |  | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |  |
| DGCs.Cubiertas.TipoCobertura | * | number(2) | 9999999999999999 | Tipo de cobertura |  |  |
| **FinalidadCosecha** | 0..n |  |  |  |  |  |
| FinalidadCosecha.IdFinalidad | * | number(2) | Validar contra el catálogo | Finalidad de la cosecha | Catálogo de Finalidad de la cosecha |  |
| GestionInsumos | * | boolean | true,false | Indica si hay gestión de ínsumos |  | solo Excel |
| **DestinoRestoVeg** | 0..n |  |  |  |  |  |
| DestinoRestoVeg.IdDestinoRest | * | number(2) | Validar contra el catálogo | Destino del resto vegetal | Catálogo de Destino del resto vegetal |  |
| SemillasSiembra | * | boolean |  | Indica si se han obtenido semillas para siembra |  |  |
| Plantas | * | boolean |  | Indica si se han obtenido plantas, partes de planta o plantones para plantación |  |  |
| SinCosechado | * | boolean |  | Sin cosechado por razones medioambientales |  |  |
| DepositadoSuelo | * | boolean |  | Depositado en el suelo de los restos segados |  |  |
| **Maquinaria** | 0..n |  |  |  |  |  |
| Maquinaria.TipoMaquinariaUNE | * | string(12) | Validar contra catálogo |  |  |  |
| Maquinaria.PotenciaMaquinaria | * | number(8,2) |  |  |  |  |
| Maquinaria.UnidadesMedida | * | number(2) | Validar contra catálogo |  |  |  |
| Maquinaria.TipoEnergia | * | number(2) | Validar contra catálogo |  |  |  |
| Maquinaria.NumRepeticiones | * | number(3) |  |  |  |  |
| Maquinaria.Duracion | * | number(8,2) |  |  |  |  |

## Actividades › TratamFito

Tratamiento fitosanitario Ocurrencia: `0..n`. Campos: 47, obligatorios: 13.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaTratamFito | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean | true,false | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha de inicio del tratamiento |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha de fin del tratamiento |  |  |
| HoraTratamiento |  | string(8) | HH:MM:SS | Hora del tratamiento |  |  |
| FechaSeca |  | date | dd/mm/yyyy | Fecha seca para tto. Herbicida o fitosanitario en arroz | Obligatorio para producto arroz (80) |  |
| Actividad |  | number(1) | 0 mantenimiento 1 eliminación | Actividad sobre la cubierta | Rellenar solo en caso de que se realice tratamiento sobre cubiertas |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.Superficie |  | number(8,2) | 999999,99 | Superficie tratada en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario tras la implantación del cultivo |  |
| DGCs.EstadoFenologico |  | number(2) | Validar contra catálogo | Estado fenológico del cultivo |  |  |
| **DGCs.HuertaVivero** | 0..n |  |  |  |  |  |
| DGCs.HuertaVivero.Producto | * | number(4) | Validar contra el catálogo | Detalles del producto HUERTA y VIVEROS | Catálogo de Productos |  |
| **DGCs.Cubiertas** | 0..n |  |  |  | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |  |
| DGCs.Cubiertas.TipoCobertura | * | number(2) | 9999999999999999 | Tipo de cobertura |  |  |
| **ProblematicaFito** | 1 |  |  | Problemática fitosanitaria | Se debe indicar al menos una de las problematicas |  |
| **ProblematicaFito.Enfermedades** | 0..1 |  |  | Enfermedades |  |  |
| **ProblematicaFito.Enfermedades.TipoEnfermedad** | 0..n | number(3) | Validar contra catálogo | Tipo de enfermedad como problemática fitosanitaria identificada en la DGC | Catálogo de Enfermedades |  |
| **ProblematicaFito.ArtropodosGasteropodos** | 0..1 |  |  | Plagas |  |  |
| **ProblematicaFito.ArtropodosGasteropodos.TipoPlaga** | 0..n | number(3) | Validar contra catálogo | Tipo de plaga como problemática fitosanitaria identificada en la DGC | Catálogo de Plagas |  |
| **ProblematicaFito.MalasHierbas** | 0..1 |  |  | Malas Hierbas |  |  |
| **ProblematicaFito.MalasHierbas.TipoMalaHierba** | 0..n | number(3) | Validar contra catálogo | Tipo de mala hierba como problemática fitosanitaria identificada en la DGC | Catálogo de Malas Hierbas |  |
| **ProblematicaFito.ReguladoresOtros** | 0..1 |  |  | Reguladores, Bioestiumuladores y otros |  |  |
| **ProblematicaFito.ReguladoresOtros.TipoRegulador** | 0..n | number(3) | Validar contra catálogo | Tipo de regulador de crecimiento, rodenticidas y otros | Catálogo de Reguladores del crecimiento y otros |  |
| **Justificaciones** | 1..n |  |  |  |  |  |
| Justificaciones.JustAct | * | number(1) | Validar contra catálogo | Motivo por el que se realiza la aplicación fitosanitaria | Catálogo de Justificación de la Actuación |  |
| **OtrasActuacionesFito** | 0..1 |  |  | Otras actuaciones fitosanitarias | Se debe indicar al menos una "otra actuacion fitosanitaria" o un producto |  |
| OtrasActuacionesFito.TipoMedida | * | number(2) | Validar contra catálogo | Tipo de medida del medio de defensa fitosanitario aplicada | Catálogo de Tipo de Medida Fitosanitaria |  |
| OtrasActuacionesFito.Cantidad |  | number(8,2) | 999999.99 |  | Indicar solo en caso en que la alternativa no química sea: Suelta de OCB, Plantas banker o reservorio, Mallas anti-insectos, Fitosanitarios biológicos, Trampas y otros y Feromonas y atrayentes para monitoreo. Según Anexo V Definidor de variables 3.11. |  |
| OtrasActuacionesFito.Unidad |  | number(2) | Validar contra catálogo | Unidad de intensidad de medida del medio de defensa fitosanitaria | Unidades válidas: Unidades; uds./m2; uds./ha (Suelta de OCB en cultivos y Plantas banker o reservorio en cultivos); m2; m2 malla/ha (Mallas anti-insectos en cultivos); kg; kg/ha (Fitosanitarios biológicos en cultivos); Unidades; uds./ha (Trampas y otros en cultivos); Unidades; uds./m2 (Feromonas y atrayentes para monitoreo). Según Anexo V Definidor de variables 3.11. |  |
| OtrasActuacionesFito.NumRegistroMDF |  | string(10) |  | Indica el número de registro MDF del medio de defensa fitosanitaria | Solo se muestra en caso en que la alternativa no química sea: suelta OCB, plantas banker o reservorio y trampas cromotrópicas |  |
| OtrasActuacionesFito.BuenasPracticas |  | number(2) |  | Catálogo de buenas prácticas |  |  |
| **ProductosFito** | 0..n |  |  | Productos fitosanitarios | Se debe indicar al menos una "otra actuacion fitosanitaria" o un producto |  |
| ProductosFito.TipoProducto | * | number(1) |  | Tipo de producto | Catálogo de tipos de producto |  |
| ProductosFito.NumRegistro |  | string(10) |  | Número de Registro del producto fitosanitario | Obligatorio para productos fitosanitarios |  |
| **ProductosFito.MateriaActivaFormulado** | 0..n |  |  |  |  | solo Excel |
| ProductosFito.MateriaActivaFormulado.MateriaActiva |  | number (5) | 99999 | Autirizaciones excepcionales | Obligatorio para tipo de producto Auntorización excepcional (4) | solo Excel |
| ProductosFito.Dosis |  | number(8,3) | 999999.99 | Dosis del producto sanitario aplicado | Se debe marcar Dosis o Cantidad, nunca ambas |  |
| ProductosFito.Cantidad |  | number(8,2) | 999999.99 | Volumen o peso del producto fitosanitario aplicado | Se debe marcar Cantidad o Dosis, nunca ambas |  |
| ProductosFito.Unidad | * | number(2) | Validar contra catálogo | Unidad del producto fitosanitario aplicado | Catálogo de Unidades de Medida |  |
| **IdentificadorAplicador** | 1..n |  |  |  |  |  |
| **IdentificadorAplicador.AplicadorEmpresa** | 1 |  |  | Aplicador o empresa de tratamientos a terceros |  |  |
| IdentificadorAplicador.AplicadorEmpresa.NumROPO | * | string(14) |  | Número de inscripción en el Registro Oficial de Productores y Operadores (ROPO) de la persona encargada de realizar la aplicación del tratamiento fitosanitario |  |  |
| **IdentificadorAplicador.EquipoAplicador** | 1 |  |  | Equipo Aplicador | Se debe indicar NumRoma, NumREGANIP o IdEquipoAplicador, pero numca ambas a la vez |  |
| IdentificadorAplicador.EquipoAplicador.NumROMA |  | string(12) |  | Número de inscripción en el Registro Oficial de Maquinaria Agrícola (ROMA) | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.NumREGANIP |  | string(12) |  | Número de incripción en REGANIP | Se indicará o NumROMA o NumREGANIP pero nunca ambos |  |
| IdentificadorAplicador.EquipoAplicador.EquipoPropio |  | boolean | true,false | Indica que el equipo aplicador es Propio. En caso contrario será Ajeno (valor por defecto) |  |  |
| IdentificadorAplicador.EquipoAplicador.IdEquipoAplicador |  | string(50) |  | Equipo aplicador no inscribible en ROMA / REGANIP | Equipo o maquinaria utilizado en la aplicación del tratamiento fitosanitario no isncribible en ROMA y REGANIP |  |
| IdentificadorAplicador.EquipoAplicador.PotenciaMaquinaria |  | number(8,2) |  |  |  |  |
| IdentificadorAplicador.EquipoAplicador.UnidadesMedida |  | number(2) |  |  |  |  |
| IdentificadorAplicador.EquipoAplicador.AplicacionManual | * | boolean |  |  |  |  |
| IdentificadorAplicador.EquipoAplicador.HorasUtilizacion |  | number(8,2) |  |  |  | solo Excel |
| IdentificadorAplicador.EquipoAplicador.TipoMaquinariaUNE |  | string(12) | Validar contra catálogo |  |  |  |
| IdentificadorAplicador.EquipoAplicador.TipoEnergia |  | number(2) | Validar contra catálogo |  |  |  |
| IdentificadorAplicador.EquipoAplicador.NumRepeticiones |  | number(3) |  |  |  |  |
| IdentificadorAplicador.EquipoAplicador.Duracion |  | number(8,2) |  |  |  |  |
| **AsesorValidacion** | 0..1 |  |  | Asesor de la validación | Identificación de las personas físicas o jurídicas que intervienen en el asesoramiento del tratamiento fitosanitario |  |
| AsesorValidacion.NumROPO | * | string(14) |  | Código ROPO del asesor de la validación |  |  |
| AsesorValidacion.Fecha |  | date | dd/mm/yyyy | Fecha de la validación |  |  |
| AsesorValidacion.Validacion |  | boolean | true,false | Validación del tratamiento |  |  |
| AsesorValidacion.Observaciones |  | string(200) |  | Observaciones al asesoramiento |  |  |
| AsesorValidacion.Confirmacion |  | boolean | true,false | Check de confirmación o firma electrónica de la validación |  |  |
| AsesorValidacion.Contrato |  | boolean | true,false | Indica si existe contrato de asesoramiento para el tratamiento fitosanitario |  |  |
| Eficacia | * | number(1) | Validar contra catálogo | Eficacia del tratamiento fitosanitario en la semilla | Catálogo de Eficacia del tratamiento |  |
| Observaciones |  | string(150) |  | Observaciones: anotaciones que el usuario considera oportunas respecto al tratamiento fitosanitario de la semilla |  |  |

## Actividades › Fertilizacion

Datos de Fertilización Ocurrencia: `0..n`. Campos: 58, obligatorios: 22.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaFerti | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha de inicio de aplicación del fertilizante |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha de fin de aplicación del fertilizante |  |  |
| DeclaraBuenasPracticas | * | boolean | true,false | Realiza buenas prácticas en la aplicación de la fertilización |  | solo Excel |
| GestionSostInsu |  | boolean |  | Gestión sostenible de ínsumos |  |  |
| **BuenasPracticas** | 1..n |  |  | Buenas Prácticas Fertilizantes |  |  |
| BuenasPracticas.TipoBPF | * | number(2) | Validar contra catálogo | Tipo de buena práctica en la aplicación de la fertilización | Catálogo de Buenas prácticas fertilizantes |  |
| **MaterialFertilizante** | 0..1 |  |  | Material fertilizante | Obligatorio en caso de que no se indique la buena práctica de abonado en verde |  |
| MaterialFertilizante.Material | * | number(2) | Validar contra catálogo | Tipo de material del producto fertilizante | Catálogo de Tipo material fertilizante |  |
| MaterialFertilizante.DetalleMaterial |  | number(5) | Validar contra catálogo | Detalle de material fertilizante | Catálogo de Detalle de material fertilizante |  |
| MaterialFertilizante.EmpresaSuministradora |  | string(150) |  | Denominación de la empresa suministradora del producto fertilizante para estiércoles y residuos aplicado a la DGC |  |  |
| MaterialFertilizante.NifEmpresa |  | string(14) |  | NIF en el caso de ser un centro gestor (Excluyente con REGA o NIMA) |  |  |
| MaterialFertilizante.REGA |  | string(14) |  | REGA de empresa suministradora de estiércoles (Excluyente con NIF o NIMA) |  |  |
| MaterialFertilizante.NIMA |  | string(50) |  | NIMA de empresa suministradora de residuos como material fertilizante (Excluyente con NIF o REGA) |  |  |
| MaterialFertilizante.TratamientoEstiercoles |  | number(2) |  | Tratamiento de estiércoles | Catálogo de tratamiento de estiércoles |  |
| **MaterialFertilizante.Macronutrientes** | 0..n |  |  | Macronutrientes |  |  |
| MaterialFertilizante.Macronutrientes.TipoMacroN | * | number(2) | Validar contra catálogo | Tipo de Macronutriente que contiene el producto fertilizante | CAT-870 Macronutrientes |  |
| MaterialFertilizante.Macronutrientes.Porcentaje |  | number(6,3) | 999.999 | Porcentaje del macronutriente en el fertilizante |  |  |
| **MaterialFertilizante.MetalesPesados** | 0..n |  |  | Metales pesados |  |  |
| MaterialFertilizante.MetalesPesados.TipoMetalP | * | number(2) | Validar contra catálogo | Tipo de metal pesado que contiene el producto fertilizante | CAT-890 Metales pesados |  |
| MaterialFertilizante.MetalesPesados.Porcentaje |  | number(6,3) | 999.999 | Porcentaje del metal pesado en el fertilizante |  |  |
| **MaterialFertilizante.Micronutrientes** | 0..n |  |  | Micronutrientes |  |  |
| MaterialFertilizante.Micronutrientes.TipoMicroN | * | number(2) | Validar contra catálogo | Tipo de Micronutriente que contiene el producto fertilizante | CAT-880 Micronutrientes |  |
| MaterialFertilizante.Micronutrientes.Porcentaje |  | number(6,3) | 999.999 | Porcentaje del micronutriente en el fertilizante |  |  |
| MaterialFertilizante.Densidad |  | number(8,2) | 999999.99 | Densidad (en caso de producto fertilizante líquido) |  |  |
| MaterialFertilizante.UnidadesMedida |  | number(2) | 99 | Unidades de medida (en caso de producto fertilizante líquido) |  |  |
| **AplicacionMaterialFertilizante** | 0..1 |  |  | Información sobre la aplicación del material fertilizante | Obligatorio en caso de que no se indique la buena práctica de abonado en verde |  |
| AplicacionMaterialFertilizante.NombreProducto |  | string(250) |  | Denominación del material fertilizante aplicado a la DGC | Sólo para los siguientes materiales fertilizantes: Inhibidores, Productos fertilizantes enmiendas calizas, Productos fertilizantes bioestimulantes y productos fertilizantes otras enmiendas |  |
| AplicacionMaterialFertilizante.AplicacionLodos | * | boolean | true,false | Indica si se ha utilizado documento de aplicación de lodos de depuradora |  |  |
| AplicacionMaterialFertilizante.TipoFertilizacion | * | number(1) | Validar contra catálogo | Tipo de Fertilización aplicada | Catálogo de Tipo Fertilización |  |
| AplicacionMaterialFertilizante.MetodoFertilizacion | * | number(2) | Validar contra catálogo | Método de Aplicación del fertilizante | Catálogo de Método de aplicación de fertilizante |  |
| AplicacionMaterialFertilizante.Dosis | * | number(10,2) |  |  |  |  |
| AplicacionMaterialFertilizante.Unidad | * | number(2) | Validar contra el catálogo |  |  |  |
| AplicacionMaterialFertilizante.AlbaranFactura |  | string(50) |  | Albarán o Nº de Factura |  | solo Excel |
| AplicacionMaterialFertilizante.EmpresaServicios |  | string(50) |  | Código REGFER de la empresa encargada de realizar la fertilización, en su caso, a partir de 2026 |  |  |
| AplicacionMaterialFertilizante.NifAplicador |  | String(14) |  | NIF Identificador aplicador |  | solo Excel |
| **EquipoAplicador** | 0..1 |  |  | Equipo Aplicador | Se debe indicar NumRoma, NumREGANIP o IdEquipoAplicador, pero numca ambas a la vez |  |
| EquipoAplicador.NumROMA |  | string(12) |  | Número de inscripción en el Registro Oficial de Maquinaria Agrícola (ROMA) | Se indicará o NumROMA o NumREGFER pero nunca ambos |  |
| EquipoAplicador.NumREGFER |  | string(50) |  | Número de incripción en REGFER | Se indicará o NumROMA o NumREGFER pero nunca ambos |  |
| EquipoAplicador.EquipoPropio |  | boolean | true,false | Indica que el equipo aplicador es Propio. En caso contrario será Ajeno (valor por defecto) |  |  |
| EquipoAplicador.IdEquipoAplicador |  | string(50) |  | Equipo aplicador no inscribible en ROMA / REGANIP | Equipo o maquinaria utilizado en la aplicación del tratamiento fitosanitario no isncribible en ROMA y REGANIP |  |
| EquipoAplicador.PotenciaMaquinaria |  | number(8,2) |  |  |  |  |
| EquipoAplicador.UnidadesMedida |  | number(2) |  |  |  |  |
| EquipoAplicador.HorasUtilizacion |  | number(10,2) |  |  |  | solo Excel |
| EquipoAplicador.TipoMaquinariaUNE |  | string(12) | Validar contra catálogo |  |  |  |
| EquipoAplicador.TipoEnergia |  | number(2) | Validar contra catálogo |  |  |  |
| EquipoAplicador.NumRepeticiones |  | number(3) |  |  |  |  |
| EquipoAplicador.Duracion |  | number(8,2) |  |  |  |  |
| **BuenasPracticasRiego** | 0..n |  |  | Buenas Prácticas Riego |  |  |
| BuenasPracticasRiego.TipoBPR | * | number(1) | Validar contra catálogo | Tipo de buena práctica realizada | Catálogo de Buenas prácticas |  |
| **Fertirrigacion** | 0..1 |  |  | Si se usa Fertirrigación | Obligatorio si: - Sistema de explotación: Regadío y/o - Buenas prácticas fertilizantes: 4, 11 o 12 y/o Método de aplicación de fertilizante: 5 o 6 |  |
| Fertirrigacion.SistemaRiego | * | number(1) | Validar contra catálogo | Sistema de Riego | Catálogo de Sistema de Riego |  |
| Fertirrigacion.Cantidad |  | number(10,2) | 999999.99 | Cantidad de agua empleada | Obligatorio indicar Cantidad o dosis de riego |  |
| Fertirrigacion.Unidad | * | number(2) | Validar contra catálogo | Unidad de riego. Indicada para la cantidad o la dosis | Catálogo de Unidades de Medida |  |
| Fertirrigacion.Dosis |  | number(10,2) | 999999.99 | Dosis de riego | Obligatorio indicar Cantidad o dosis de riego |  |
| **Fertirrigacion.OrigenAgua** | 0..n |  |  |  |  |  |
| Fertirrigacion.OrigenAgua.IdOrigenAgua | * | number(1) | Validar contra catálogo | Procedencia del agua de riego | Catálogo de Origen del agua de riego |  |
| Fertirrigacion.NumContador |  | string(14) |  | Número de contador del sistema de riego |  |  |
| Fertirrigacion.DosisN | * | number(5,2) | 999.99 | Volumen de nitrógeno aplicado, en estado nítrico. |  |  |
| Fertirrigacion.UnidadDosisN | * | number(2) |  | Catálogo |  |  |
| Fertirrigacion.DosisP | * | number(5,2) | 999.99 | Volumen de fósforo aplicado en la fertirrigación. |  |  |
| Fertirrigacion.UnidadDosisP | * | number(2) |  | Catálogo |  |  |
| Fertirrigacion.TipoEnergia |  | number(2) |  | Catálogo |  |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.Superficie |  | number(8,2) | 999999,99 | Superficie tratada en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario tras la implantación del cultivo |  |

## Actividades › PlanAbonado

Plan de abonado Ocurrencia: `0..n`. Campos: 14, obligatorios: 8.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaPlan | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| NecesidadUFN | * | number(10,2) |  | Necesidad UF N (kg/ha) |  |  |
| NecesidadUFP2O5 | * | number(10,2) |  | Necesidad UF P2O5 (kg/ha) |  |  |
| NecesidadUFK2O | * | number(10,2) |  | Necesidad UF K2O (kg/ha) |  |  |
| ObjetivoProduccion | * | number(10,2) |  | Objetivo de producción (kg/ha) |  |  |
| CultivoPrecedente | * | number(4) |  | Producto precedente | Catálogo de productos |  |
| Herramienta | * | boolean |  | Indica si ha usado una herramienta para generar el plan de abonado |  |  |
| Asesor |  | String(50) |  | Código REGFER del asesor |  | solo Excel |
| FechaAsesoramiento |  | date | dd/mm/yyyy | Fecha de asesoramiento |  | solo Excel |
| FechaGeneracion | * | date | dd/mm/yyyy | Fecha en la que se ha generado el plan |  |  |
| **DGCs** | 1..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |

## Actividades › ComercializacionVD

Datos de Cosecha Comercializada y Venta Directa Ocurrencia: `0..n`. Campos: 23, obligatorios: 6.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaVenta | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha inicio de venta |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha fin de venta |  |  |
| ProductoVegetal | * | number(4) | 9999 | Producto vegetal | Catálogo de Producto vegetal |  |
| TipoVenta |  | number(1) |  | 1 Venta de cosecha comercializada, 0 venta directa |  |  |
| Cantidad | * | number(10,2) | 99999999.99 | Cantidad de producto comercializado de la explotación |  |  |
| Unidad | * | number(2) | Validar contra catálogo | Unidad del producto comercializado | Catálogo de Unidades de Medida |  |
| NumFactura |  | string(50) |  | Nº Factura o Albarán del producto comercializado |  | solo Excel |
| NumLote |  | string(50) |  | Nº Lote del producto comercializado |  | solo Excel |
| NumRegDigital |  | string(50) |  | Número de registro digital de productos alimentarios de comprador |  | solo Excel |
| IdComprador |  | string(14) |  | NIF/NIE del comprador |  | solo Excel |
| Nombre |  | string(150) |  | Nombre |  | solo Excel |
| PrimerApellido |  | string(50) |  |  |  | solo Excel |
| SegundoApellido |  | string(50) |  |  |  | solo Excel |
| RazonSocial |  | string(150) |  | Razón Social |  | solo Excel |
| Direccion |  | string(150) |  | Dirección de residencia del comprador |  | solo Excel |
| Provincia |  | string(2) | Validar contra la lista de valores | Provincia de residencia del comprador | Catálogo LV-20. Provincias según INE | solo Excel |
| Municipio |  | string(3) | Validar contra catálogo | Municipio de residencia del comprador | Catálogo CAT-10. Municipios según INE | solo Excel |
| CP |  | string(5) |  | Cópdigo postal del comprador |  | solo Excel |
| Pais |  | string(4) | Validar contra catálogo | Pais del comprador | Catálogo de paises | solo Excel |
| **DGCs** | 0..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad | solo Excel |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos | solo Excel |

## Actividades › Analitica

Datos de Análisis realizados Ocurrencia: `0..n`. Campos: 21, obligatorios: 5.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaAna | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| MaterialAnalizado | * | number(1) | Validar contra catálogo | Tipo de material sometido a análisis | Catálogo de Material analizado |  |
| Fecha | * | date | dd/mm/yyyy | Fecha de la toma de la muestra |  |  |
| Laboratorio |  | string(150) |  | Razón social Laboratorio |  |  |
| Nif |  | String(9) |  | Nif del laboratorio |  |  |
| NumBoletin |  | string(50) |  | Número de Boletín de Análisis |  |  |
| **TiposAnalisis** | 0..n |  |  |  |  |  |
| TiposAnalisis.TipoAnalisis | * | number(1) | Validar contra catálogo | Tipo de Análisis | Catálogo de Tipo de Análisis |  |
| **TiposSustancias** | 0..n |  |  |  |  |  |
| TiposSustancias.TipoSustancia | * | number(4) | Validar contra catálogo | Tipo de Sustancia activa | Catálogo de Tipo de sustancias activas |  |
| **ParametrosSuelo** | 0..1 |  |  | Parámetros del suelo |  |  |
| ParametrosSuelo.MateriaOrganica |  | number(5,2) | 999.99 | Porcentaje de materia orgánica |  |  |
| ParametrosSuelo.Arena |  | number(5,2) | 999.99 | Porcentaje de arena |  |  |
| ParametrosSuelo.Limo |  | number(5,2) | 999.99 | Porcentaje de limo |  |  |
| ParametrosSuelo.Arcilla |  | number(5,2) | 999.99 | Porcentaje de arcilla |  |  |
| ParametrosSuelo.Ph |  | number(4,2) | 99.99 | Contenido de pH |  |  |
| ParametrosSuelo.FosforoAsimilable |  | number(5,2) | 999.99 | ppm de fóssforo asimilable |  |  |
| ParametrosSuelo.PotasioAsimilable |  | number(5,2) | 999.99 | ppm de potasio asimilable |  |  |
| ParametrosSuelo.NitrogenoTotal |  | number(5,2) | 999.99 | Porcentaje de nitrógeno total |  |  |
| ParametrosSuelo.Conductividad |  | number(5,2) | 999.99 | Conductividad eléctrica a 25ºC en dS/m |  |  |
| **DGCs** | 0..n |  |  |  | Todas las DGCs incluidas deben ser del mismo prodcuto y variedad |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo | Indicar junto con DGC |  |

## Actividades › Pastoreo

Datos de Pastoreo Ocurrencia: `0..n`. Campos: 14, obligatorios: 9.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaPastoreo | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha inicio de pastoreo |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha fin de pastoreo |  |  |
| AnimalesTerceros | * | boolean |  | Indica si los animales son de terceros | No puede indicarse No a la vez en animales terceros y propios |  |
| AnimalesPropios | * | boolean |  | Indica si los animales son de la explotación | No puede indicarse No a la vez en animales terceros y propios |  |
| **Animales** | 0..n |  |  |  |  |  |
| Animales.REGA | * | string(14) |  | Código de los animales |  |  |
| Animales.Numero | * | number(10) |  | número de animales de la especie |  |  |
| Animales.Especie | * | number(1) | Validar contra el catálogo | Especie de animales | Catálogo de especies |  |
| **DGCs** | 1..n |  |  |  |  |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.Superficie |  | number(8,2) |  | superficie pastada |  |  |
| **DGCs.Cubiertas** | 0..n |  |  |  | No se pueden indicar en la misma actividad DGCs con cubierta y sin cubierta |  |
| DGCs.Cubiertas.TipoCobertura | * | number(2) | 9999999999999999 | Tipo de cobertura |  |  |

## Actividades › DatosCubierta

Datos de Cubierta Ocurrencia: `0..n`. Campos: 11, obligatorios: 4.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaCubierta | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FecEstablecimientoCub | * | date | dd/mm/yyyy | Fecha de establecimiento de la cubierta | Fecha de establecimiento de la cubierta vegetal espontánea o sembrada con presencia viva sobra el terreno |  |
| AnchuraCubierta |  | number(8,2) | 999999.99 | Anchura de la cubierta del suelo en metros |  |  |
| AnchuraLibreProy |  | number(8,2) | 999999.99 | Anchura libre de la proyección de copa de la cubierta para cultivos permanentes en metros |  |  |
| TipoCobertura |  | number(1) |  | Tipo de cobertura de suelo | Catálogo de coberturas de suelo |  |
| **ActividadCubierta** | 1..n |  |  |  |  | solo Excel |
| ActividadCubierta.ActSobreCubierta | * | number(2) | Validar contra catálogo | Actividad que se ejerce en la DGC sobre la cobertura del suelo de cultivos permanentes | Catálogo de actividad de la cubierta | solo Excel |
| ActividadCubierta.Fecha | * | date | dd/mm/yyyy |  |  | solo Excel |
| **DGCs** | 1..n |  |  |  |  |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |

## Actividades › LaboresCulturales

Datos de Cubierta Ocurrencia: `0..n`. Campos: 18, obligatorios: 11.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaLabor | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha inicio de la labor |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha fin de la labor |  |  |
| TipoLabor | * | number(2) | 99 | Tipo de labor |  |  |
| DepositadoSueloDesb |  | boolean |  | Indica si se han depositado en el suelo los restos desbrozados |  |  |
| DepositadoSueloPoda |  | boolean |  | Indica si se han depositado en el suelo los restos de poda |  |  |
| **Maquinaria** | 0..n |  |  |  |  |  |
| Maquinaria.TipoMaquinariaUNE | * | string(12) | Validar contra catálogo |  |  |  |
| Maquinaria.PotenciaMaquinaria | * | number(8,2) |  |  |  |  |
| Maquinaria.UnidadesMedida | * | number(2) | Validar contra catálogo |  |  |  |
| Maquinaria.TipoEnergia | * | number(2) | Validar contra catálogo |  |  |  |
| Maquinaria.NumRepeticiones | * | number(3) |  |  |  |  |
| Maquinaria.Duracion | * | number(8,2) |  |  |  |  |
| **DGCs** | 1..n |  |  |  |  |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.Superficie |  | number(8,2) | 999999.99 | Superficie de labor en hectáreas | Este campo es igual a la superficie DGC salvo que se indique lo contrario |  |
| **DGCs.Cubiertas** | 0..n |  |  |  |  |  |
| DGCs.Cubiertas.TipoCobertura | * | number(2) | 9999999999999999 | Tipo de cobertura |  |  |

## Actividades › Riego

Datos de Cubierta Ocurrencia: `0..n`. Campos: 15, obligatorios: 8.

| Campo | Oblig. | Tipo | Formato | Descripción | Observaciones | Nota |
|---|---|---|---|---|---|---|
| IdAjenaRiego | * | number(10) | 9999999999 | Identificador de la actividad en origen |  |  |
| Borrar |  | boolean |  | Indica si se quiere borrar la actividad |  |  |
| FechaInicio | * | date | dd/mm/yyyy | Fecha inicio del riego |  |  |
| FechaFin | * | date | dd/mm/yyyy | Fecha fin del riego |  |  |
| SistemaRiego | * | number(2) | Validar contra catálogo | Sistema de riego |  |  |
| Cantidad | * | number(8,2) |  | Cantidad |  |  |
| UnidadMedida | * | number(2) | Validar contra catálogo |  |  |  |
| **OrigenAgua** | 0..n |  |  |  |  |  |
| OrigenAgua.IdOrigenAgua | * | number(1) | Validar contra catálogo | Procedencia del agua de riego | Catálogo de Origen del agua de riego |  |
| TipoEnergia |  | number(2) | Validar contra catálogo |  |  |  |
| NumContador |  | string(14) | Número de contador del sistema de riego |  |  |  |
| **BuenasPracticasRiego** | 0..n |  |  | Buenas Prácticas Riego |  |  |
| BuenasPracticasRiego.TipoBPR | * | number(1) | Validar contra catálogo | Tipo de buena práctica realizada durante el riego | Catálogo de Buenas prácticas de riego |  |
| **DGCs** | 1..n |  |  |  |  |  |
| DGCs.CodigoDGC |  | number(16) | 9999999999999999 | Código del recinto | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoDGCAjena |  | number(16) | 9999999999999999 | Código de la DGC no vinculada a REA | Indicar código de la DGC o DGCAjena, pero nunca ambos |  |
| DGCs.CodigoCultivo |  | number(16) | 9999999999999999 | Código del cultivo interno del Registro | Indicar junto con CodigoDGC |  |
| DGCs.Superficie |  | number(8,2) | 999999.99 | Superficie regada | Este campo es igual a la superficie DGC salvo que se indique lo contrario |  |
