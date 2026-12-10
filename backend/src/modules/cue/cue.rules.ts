/**
 * Reglas entre campos del cuaderno (docs/cue/reglas-3.11.4.md).
 * Cada regla mira un elemento de una sección (una actividad) y devuelve avisos con la
 * ruta relativa a ese elemento; `aplicarReglas` les pone la ruta completa.
 */
import {
  type Aviso,
  type CuadernoCue,
  type CueSeccion,
  type SeccionesActividades,
  SECCIONES_DATOS_EXPLOTACION,
  etiqueta,
} from './cue.types';

export interface ContextoRegla {
  /** Código de producto (cultivo) SIEX de una DGC, o null si no se conoce. */
  cultivoDe(codigoDgc: string): number | null;
  /** `<producto>:<variedad>` de una DGC, o null si no se conoce. */
  claveCultivoDe(codigoDgc: string): string | null;
  /** Todas las actividades del cuaderno, para las reglas entre secciones. */
  actividades: SeccionesActividades;
}

/** Sin datos de las parcelas: las reglas que dependen del cultivo no avisan. */
export const CONTEXTO_VACIO: ContextoRegla = {
  cultivoDe: () => null,
  claveCultivoDe: () => null,
  actividades: {},
};

type Item = Record<string, unknown>;
export type Comprobacion = (item: Item, ctx: ContextoRegla) => Omit<Aviso, 'regla'>[];

export interface Regla {
  id: string;
  seccion: CueSeccion | 'cabecera';
  descripcion: string;
  comprobar(item: Item, ctx: ContextoRegla): Aviso[];
}

// ---------------------------------------------------------------------------
// Recorrido de rutas relativas (las listas se recorren solas)
// ---------------------------------------------------------------------------

interface Punto {
  valor: unknown;
  ruta: string;
}

/** Todos los valores en `ruta` ("ProductosFito.Dosis"), entrando en cada elemento de las listas. */
function puntos(item: Item, ruta: string): Punto[] {
  let actuales: Punto[] = [{ valor: item, ruta: '' }];
  for (const campo of ruta.split('.').filter(Boolean)) {
    const siguientes: Punto[] = [];
    for (const p of actuales) {
      const lista = Array.isArray(p.valor) ? p.valor.map((v, i) => ({ valor: v, ruta: `${p.ruta}[${i}]` })) : [p];
      for (const e of lista) {
        if (e.valor && typeof e.valor === 'object' && !Array.isArray(e.valor)) {
          siguientes.push({ valor: (e.valor as Item)[campo], ruta: e.ruta ? `${e.ruta}.${campo}` : campo });
        }
      }
    }
    actuales = siguientes;
  }
  return actuales;
}

/** Objetos padre de la ruta (cada elemento si es una lista). */
function padres(item: Item, rutaPadre: string): Punto[] {
  if (!rutaPadre) return [{ valor: item, ruta: '' }];
  return puntos(item, rutaPadre).flatMap((p) =>
    Array.isArray(p.valor) ? p.valor.map((v, i) => ({ valor: v, ruta: `${p.ruta}[${i}]` })) : [p],
  ).filter((p) => p.valor && typeof p.valor === 'object');
}

const separar = (ruta: string): [string, string] => {
  const i = ruta.lastIndexOf('.');
  return i < 0 ? ['', ruta] : [ruta.slice(0, i), ruta.slice(i + 1)];
};
const unir = (base: string, campo: string) => (base ? `${base}.${campo}` : campo);
const tieneValor = (v: unknown) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0);
const codigoTexto = (v: unknown) => (v === undefined || v === null ? null : String(v));

// ---------------------------------------------------------------------------
// Ayudantes
// ---------------------------------------------------------------------------

/** Nunca los dos campos a la vez en el mismo objeto. `rutaA` y `rutaB` tienen el mismo padre. */
export function exclusion(rutaA: string, rutaB: string): Comprobacion {
  const [padre, a] = separar(rutaA);
  const [, b] = separar(rutaB);
  return (item) =>
    padres(item, padre)
      .filter((p) => tieneValor((p.valor as Item)[a]) && tieneValor((p.valor as Item)[b]))
      .map((p) => ({
        ruta: unir(p.ruta, a),
        nivel: 'obligatorio' as const,
        mensaje: `No se pueden indicar a la vez ${etiqueta(a)} y ${etiqueta(b)}: elige uno.`,
      }));
}

/** Al menos uno de los campos con valor (listas no vacías). */
export function alMenosUno(rutas: string[]): Comprobacion {
  return (item) =>
    rutas.some((r) => puntos(item, r).some((p) => tieneValor(p.valor)))
      ? []
      : [
          {
            ruta: rutas[0]!,
            nivel: 'obligatorio' as const,
            mensaje: `Hay que indicar al menos uno de estos datos: ${rutas.map((r) => etiqueta(separar(r)[1])).join(', ')}.`,
          },
        ];
}

/** Obligatorio cuando se cumple la condición, evaluada sobre el objeto padre del campo. */
export function obligatorioSi(ruta: string, condicion: (padre: Item, ctx: ContextoRegla) => boolean): Comprobacion {
  const [padre, campo] = separar(ruta);
  return (item, ctx) =>
    padres(item, padre)
      .filter((p) => condicion(p.valor as Item, ctx) && !tieneValor((p.valor as Item)[campo]))
      .map((p) => ({ ruta: unir(p.ruta, campo), nivel: 'obligatorio' as const, mensaje: `Falta ${etiqueta(campo)}.` }));
}

/** Todas las DGC de la lista con el mismo producto y variedad. */
export function mismoCultivo(rutaDgcs: string): Comprobacion {
  return (item, ctx) => {
    const claves = new Set(
      puntos(item, `${rutaDgcs}.CodigoDGC`)
        .map((p) => codigoTexto(p.valor))
        .filter((c): c is string => c !== null)
        .map((c) => ctx.claveCultivoDe(c))
        .filter((c): c is string => c !== null),
    );
    return claves.size > 1
      ? [
          {
            ruta: rutaDgcs,
            nivel: 'obligatorio' as const,
            mensaje: 'Todas las parcelas de una anotación tienen que ser del mismo cultivo y variedad.',
          },
        ]
      : [];
  };
}

/** No se mezclan en la misma actividad DGC con cubierta y sin cubierta. */
export function cubiertasUniformes(rutaDgcs: string): Comprobacion {
  return (item) => {
    const conCubierta = padres(item, rutaDgcs).map((p) => tieneValor((p.valor as Item).Cubiertas));
    return conCubierta.includes(true) && conCubierta.includes(false)
      ? [
          {
            ruta: rutaDgcs,
            nivel: 'obligatorio' as const,
            mensaje: 'No se pueden mezclar en la misma anotación parcelas con cubierta y sin cubierta.',
          },
        ]
      : [];
  };
}

/** Producto SIEX del arroz. */
const PRODUCTO_ARROZ = 80;
/** Tipos de producto con número de registro: registrado (1) e importación paralela (3). */
const TIPOS_CON_REGISTRO = [1, 3];

const definir = (id: string, seccion: Regla['seccion'], descripcion: string, comprobacion: Comprobacion): Regla => ({
  id,
  seccion,
  descripcion,
  comprobar: (item, ctx) => comprobacion(item, ctx).map((a) => ({ ...a, regla: id })),
});

// ---------------------------------------------------------------------------
// Reglas de los bloques comunes (DGC, productos, equipo aplicador)
// ---------------------------------------------------------------------------

const dgcNuncaAmbas = (id: string, s: CueSeccion, base = 'DGCs') =>
  definir(id, s, 'DGC o DGC ajena, nunca las dos', exclusion(unir(base, 'CodigoDGC'), unir(base, 'CodigoDGCAjena')));

const cultivoConDgc = (id: string, s: CueSeccion, base = 'DGCs') =>
  definir(
    id,
    s,
    'El código de cultivo va junto con el código de DGC',
    obligatorioSi(unir(base, 'CodigoCultivo'), (dgc) => tieneValor(dgc.CodigoDGC)),
  );

const dgcsMismoCultivo = (id: string, s: CueSeccion) =>
  definir(id, s, 'Todas las DGC del mismo producto y variedad', mismoCultivo('DGCs'));

const dgcsCubiertas = (id: string, s: CueSeccion) =>
  definir(id, s, 'No mezclar DGC con cubierta y sin cubierta', cubiertasUniformes('DGCs'));

const dosisOCantidad = (id: string, s: CueSeccion) =>
  definir(id, s, 'Dosis o cantidad del producto, nunca las dos', exclusion('ProductosFito.Dosis', 'ProductosFito.Cantidad'));

const romaOReg = (id: string, s: CueSeccion, base: string, otro: 'NumREGANIP' | 'NumREGFER') =>
  definir(id, s, `ROMA o ${otro}, nunca los dos`, exclusion(`${base}.NumROMA`, `${base}.${otro}`));

/** Materia activa obligatoria si el producto es una autorización excepcional (TipoProducto 4). */
const materiaActivaSiExcepcional = (id: string, s: CueSeccion, rutaMateria: string) =>
  definir(
    id,
    s,
    'Materia activa obligatoria en autorizaciones excepcionales (tipo de producto 4)',
    (item) => {
      const relativa = rutaMateria.slice('ProductosFito.'.length);
      return padres(item, 'ProductosFito')
        .filter((p) => (p.valor as Item).TipoProducto === 4)
        .filter((p) => !puntos(p.valor as Item, relativa).some((x) => tieneValor(x.valor)))
        .map((p) => ({
          ruta: `${p.ruta}.${relativa}`,
          nivel: 'obligatorio' as const,
          mensaje: `Falta ${etiqueta(separar(relativa)[1])}: es obligatoria en las autorizaciones excepcionales.`,
        }));
    },
  );

/**
 * Con Cantidad (lo gastado en total), la Junta solo admite unidades absolutas. No está en
 * el Excel: lo devolvió el IUWS de integración el 10/12/2026 ("Unidad: 18 no está en la
 * lista de valores posibles : (4,5,11,25,26,27)"). 4 L, 5 kg, 11 uds., 25 difusores,
 * 26 tabletas, 27 trampas.
 */
const UNIDADES_CANTIDAD = [4, 5, 11, 25, 26, 27];
const unidadDeCantidad = (id: string, s: CueSeccion) =>
  definir(id, s, 'Con Cantidad, la unidad es L, kg, uds., difusores, tabletas o trampas', (item) =>
    padres(item, 'ProductosFito')
      .filter((p) => tieneValor((p.valor as Item).Cantidad))
      .filter((p) => !UNIDADES_CANTIDAD.includes(Number((p.valor as Item).Unidad)))
      .map((p) => ({
        ruta: `${p.ruta}.Unidad`,
        nivel: 'obligatorio' as const,
        mensaje:
          'Con "Por cantidad" la unidad tiene que ser litros, kilos, unidades, difusores, tabletas o trampas. Si es por hectárea (L/ha, kg/ha), elige "Por dosis".',
      })),
  );

export const REGLAS: Regla[] = [
  dgcNuncaAmbas('R-CambioCultivoDGC-01', 'CambioCultivoDGC', ''),
  cultivoConDgc('R-CambioCultivoDGC-03', 'CambioCultivoDGC', ''),

  dgcsMismoCultivo('R-EnergiaUtilizada-01', 'EnergiaUtilizada'),
  dgcNuncaAmbas('R-EnergiaUtilizada-02', 'EnergiaUtilizada'),

  dgcsMismoCultivo('R-ActividadAgraria-01', 'ActividadAgraria'),
  dgcNuncaAmbas('R-ActividadAgraria-02', 'ActividadAgraria'),

  materiaActivaSiExcepcional('R-TratamientosPostCosecha-03', 'TratamientosPostCosecha', 'ProductosFito.MateriaActiva'),
  dosisOCantidad('R-TratamientosPostCosecha-04', 'TratamientosPostCosecha'),
  romaOReg('R-TratamientosPostCosecha-06', 'TratamientosPostCosecha', 'IdentificadorAplicador.EquipoAplicador', 'NumREGANIP'),

  materiaActivaSiExcepcional('R-TratamientosEdifInstalaciones-03', 'TratamientosEdifInstalaciones', 'ProductosFito.MateriaActiva'),
  dosisOCantidad('R-TratamientosEdifInstalaciones-04', 'TratamientosEdifInstalaciones'),
  romaOReg('R-TratamientosEdifInstalaciones-06', 'TratamientosEdifInstalaciones', 'IdentificadorAplicador.EquipoAplicador', 'NumREGANIP'),

  dgcsMismoCultivo('R-SiembraPlantacion-02', 'SiembraPlantacion'),
  dgcNuncaAmbas('R-SiembraPlantacion-03', 'SiembraPlantacion'),
  cultivoConDgc('R-SiembraPlantacion-05', 'SiembraPlantacion'),

  materiaActivaSiExcepcional('R-UsoSemillaTratada-04', 'UsoSemillaTratada', 'ProductosFito.MateriaActiva'),
  dgcsMismoCultivo('R-UsoSemillaTratada-05', 'UsoSemillaTratada'),
  dgcNuncaAmbas('R-UsoSemillaTratada-06', 'UsoSemillaTratada'),

  dgcsMismoCultivo('R-Cosecha-01', 'Cosecha'),
  dgcNuncaAmbas('R-Cosecha-02', 'Cosecha'),
  cultivoConDgc('R-Cosecha-04', 'Cosecha'),
  dgcsCubiertas('R-Cosecha-05', 'Cosecha'),

  dgcsMismoCultivo('R-TratamFito-02', 'TratamFito'),
  dgcNuncaAmbas('R-TratamFito-03', 'TratamFito'),
  cultivoConDgc('R-TratamFito-05', 'TratamFito'),
  dgcsCubiertas('R-TratamFito-06', 'TratamFito'),
  // El esquema 3.11.4 pone MateriaActiva en el producto (no en MateriaActivaFormulado).
  materiaActivaSiExcepcional('R-TratamFito-11', 'TratamFito', 'ProductosFito.MateriaActiva'),
  definir(
    'R-TratamFito-01',
    'TratamFito',
    'FechaSeca obligatoria en arroz (producto 80)',
    obligatorioSi('FechaSeca', (item, ctx) =>
      ((item.DGCs as { CodigoDGC?: unknown }[] | undefined) ?? []).some((d) => ctx.cultivoDe(String(d.CodigoDGC)) === PRODUCTO_ARROZ),
    ),
  ),
  definir(
    'R-TratamFito-07',
    'TratamFito',
    'Al menos una problemática',
    alMenosUno([
      'ProblematicaFito.ArtropodosGasteropodos.TipoPlaga',
      'ProblematicaFito.Enfermedades.TipoEnfermedad',
      'ProblematicaFito.MalasHierbas.TipoMalaHierba',
      'ProblematicaFito.ReguladoresOtros.TipoRegulador',
    ]),
  ),
  definir(
    'R-TratamFito-08',
    'TratamFito',
    'Al menos otra actuación fitosanitaria o un producto',
    alMenosUno(['ProductosFito', 'OtrasActuacionesFito.TipoMedida']),
  ),
  definir(
    'R-TratamFito-10',
    'TratamFito',
    'NumRegistro obligatorio en productos registrados (1) e importaciones paralelas (3)',
    obligatorioSi('ProductosFito.NumRegistro', (p) => TIPOS_CON_REGISTRO.includes(p.TipoProducto as number)),
  ),
  dosisOCantidad('R-TratamFito-12', 'TratamFito'),
  unidadDeCantidad('R-TratamFito-90', 'TratamFito'),
  romaOReg('R-TratamFito-14', 'TratamFito', 'IdentificadorAplicador.EquipoAplicador', 'NumREGANIP'),

  romaOReg('R-Fertilizacion-03', 'Fertilizacion', 'EquipoAplicador', 'NumREGFER'),
  dgcsMismoCultivo('R-Fertilizacion-06', 'Fertilizacion'),
  dgcNuncaAmbas('R-Fertilizacion-07', 'Fertilizacion'),
  cultivoConDgc('R-Fertilizacion-09', 'Fertilizacion'),

  dgcsMismoCultivo('R-PlanAbonado-01', 'PlanAbonado'),
  dgcNuncaAmbas('R-PlanAbonado-02', 'PlanAbonado'),
  cultivoConDgc('R-PlanAbonado-04', 'PlanAbonado'),

  dgcsMismoCultivo('R-ComercializacionVD-01', 'ComercializacionVD'),
  dgcNuncaAmbas('R-ComercializacionVD-02', 'ComercializacionVD'),

  dgcsMismoCultivo('R-Analitica-01', 'Analitica'),
  dgcNuncaAmbas('R-Analitica-02', 'Analitica'),
  cultivoConDgc('R-Analitica-04', 'Analitica'),

  dgcNuncaAmbas('R-Pastoreo-03', 'Pastoreo'),
  cultivoConDgc('R-Pastoreo-05', 'Pastoreo'),
  dgcsCubiertas('R-Pastoreo-06', 'Pastoreo'),

  dgcNuncaAmbas('R-DatosCubierta-01', 'DatosCubierta'),
  cultivoConDgc('R-DatosCubierta-03', 'DatosCubierta'),

  dgcNuncaAmbas('R-LaboresCulturales-01', 'LaboresCulturales'),
  cultivoConDgc('R-LaboresCulturales-03', 'LaboresCulturales'),

  dgcNuncaAmbas('R-Riego-01', 'Riego'),
  cultivoConDgc('R-Riego-03', 'Riego'),
];

/**
 * Reglas propias de cada sección: se implementan en la fase de esa sección y se
 * quitan de aquí. La prueba de cobertura exige que todo id de reglas-3.11.4.md esté
 * en REGLAS o aquí.
 */
export const PENDIENTES_POR_FASE: Record<string, string[]> = {
  'Fase 2 (Cosecha y venta)': [],
  'Fase 3 (Abonado y análisis)': ['R-Fertilizacion-01', 'R-Fertilizacion-05'],
  'Fase 4 (Pastoreo)': ['R-Pastoreo-01'],
  'Fase 5 (resto)': [
    'R-ActividadAgraria-04',
    'R-TratamientosPostCosecha-01',
    'R-TratamientosPostCosecha-02',
    'R-TratamientosEdifInstalaciones-01',
    'R-TratamientosEdifInstalaciones-02',
    'R-SiembraPlantacion-01',
    'R-SiembraPlantacion-06',
    'R-SiembraPlantacion-08',
    'R-UsoSemillaTratada-01',
    'R-UsoSemillaTratada-02',
    'R-UsoSemillaTratada-03',
    'R-UsoSemillaTratada-08',
  ],
};

const REGLAS_POR_SECCION = (() => {
  const m = new Map<string, Regla[]>();
  for (const r of REGLAS) m.set(r.seccion, [...(m.get(r.seccion) ?? []), r]);
  return m;
})();

const esDatosExplotacion = (s: string) => (SECCIONES_DATOS_EXPLOTACION as readonly string[]).includes(s);

/** Aplica todas las reglas a cada elemento de cada sección del cuaderno. */
export function aplicarReglas(cuaderno: CuadernoCue | unknown, ctx: ContextoRegla): Aviso[] {
  const lista = (cuaderno as { CUADERNO?: unknown }).CUADERNO;
  if (!Array.isArray(lista)) return [];
  const avisos: Aviso[] = [];
  lista.forEach((cabecera: Record<string, unknown>, i) => {
    for (const bloque of ['DatosExplotacion', 'ActividadesExplotacion'] as const) {
      const secciones = (cabecera?.[bloque] ?? {}) as Record<string, unknown>;
      for (const [seccion, items] of Object.entries(secciones)) {
        if (!Array.isArray(items) || esDatosExplotacion(seccion) !== (bloque === 'DatosExplotacion')) continue;
        const reglas = REGLAS_POR_SECCION.get(seccion) ?? [];
        items.forEach((item, j) => {
          if (!item || typeof item !== 'object') return;
          const base = `CUADERNO[${i}].${bloque}.${seccion}[${j}]`;
          for (const r of reglas) {
            for (const a of r.comprobar(item as Item, ctx)) {
              avisos.push({ ...a, ruta: a.ruta ? `${base}.${a.ruta}` : base });
            }
          }
        });
      }
    }
  });
  return avisos;
}
