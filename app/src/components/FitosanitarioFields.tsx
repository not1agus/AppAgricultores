import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { FormSection } from '@/components/FormSection';

import { TextField } from '@/components/TextField';
import {
  CANTIDAD_UNIDADES,
  CantidadUnidad,
  FITOSANITARIO_DOSIS_UNITS,
  Fitosanitario,
  FitosanitarioDosisUnit,
  NIF_RE,
} from '@/services/actividades.service';
import {
  catalogosService,
  SiexCatalogos,
  SiexProblematicaTipo,
} from '@/services/catalogos.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

// String-form mirror of Fitosanitario: every field is a TextField string so
// validation lives in one place (parseFitosanitarioDraft). Units start empty
// on purpose — the user must pick one, nothing is preselected for them.
export interface FitosanitarioDraft {
  productoComercial: string;
  numeroRegistro: string;
  materiaActiva: string;
  dosis: string;
  dosisUnidad: FitosanitarioDosisUnit | '';
  plagaObjetivo: string;
  plazoSeguridadDias: string;
  volumenCaldoLHa: string;
  operadorNombre: string;
  operadorCarnet: string;
  cultivoEspecie: string;
  cultivoVariedad: string;
  superficieTratadaHa: string;
  justificacion: string;
  cantidadProducto: string;
  cantidadUnidad: CantidadUnidad | '';
  operadorNif: string;
  operadorRopo: string;
  equipoDescripcion: string;
  equipoRoma: string;
  eficacia: string;
  asesorNombre: string;
  asesorNif: string;
  asesorRopo: string;
  asesorFechaValidacion: string;
  // Códigos oficiales SIEX: listas de códigos elegidos del catálogo, vacías
  // si el usuario no ha elegido nada (nunca se rellenan por defecto).
  siexEnfermedad: number[];
  siexPlaga: number[];
  siexMalaHierba: number[];
  siexRegulador: number[];
  siexJustificacion: number[];
  siexTipoProducto: number[];
  siexUnidad: number[];
  siexEficacia: number[];
  siexEstadoFenologico: number[];
}

type StringDraftKey = {
  [K in keyof FitosanitarioDraft]: FitosanitarioDraft[K] extends string ? K : never;
}[keyof FitosanitarioDraft];

export const EMPTY_FITOSANITARIO_DRAFT: FitosanitarioDraft = {
  productoComercial: '',
  numeroRegistro: '',
  materiaActiva: '',
  dosis: '',
  dosisUnidad: '',
  plagaObjetivo: '',
  plazoSeguridadDias: '',
  volumenCaldoLHa: '',
  operadorNombre: '',
  operadorCarnet: '',
  cultivoEspecie: '',
  cultivoVariedad: '',
  superficieTratadaHa: '',
  justificacion: '',
  cantidadProducto: '',
  cantidadUnidad: '',
  operadorNif: '',
  operadorRopo: '',
  equipoDescripcion: '',
  equipoRoma: '',
  eficacia: '',
  asesorNombre: '',
  asesorNif: '',
  asesorRopo: '',
  asesorFechaValidacion: '',
  siexEnfermedad: [],
  siexPlaga: [],
  siexMalaHierba: [],
  siexRegulador: [],
  siexJustificacion: [],
  siexTipoProducto: [],
  siexUnidad: [],
  siexEficacia: [],
  siexEstadoFenologico: [],
};

const PROBLEMATICA_KEYS: Array<[SiexProblematicaTipo, 'siexEnfermedad' | 'siexPlaga' | 'siexMalaHierba' | 'siexRegulador']> = [
  ['enfermedad', 'siexEnfermedad'],
  ['plaga', 'siexPlaga'],
  ['mala_hierba', 'siexMalaHierba'],
  ['regulador', 'siexRegulador'],
];

function codigoList(n: number | null | undefined): number[] {
  return n == null ? [] : [n];
}

function numToDraft(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',');
}

export function fitosanitarioToDraft(
  f: Fitosanitario | null | undefined,
): FitosanitarioDraft {
  if (!f) return EMPTY_FITOSANITARIO_DRAFT;
  return {
    productoComercial: f.productoComercial,
    numeroRegistro: f.numeroRegistro,
    materiaActiva: f.materiaActiva ?? '',
    dosis: numToDraft(f.dosis),
    dosisUnidad: f.dosisUnidad,
    plagaObjetivo: f.plagaObjetivo,
    plazoSeguridadDias: numToDraft(f.plazoSeguridadDias),
    volumenCaldoLHa: numToDraft(f.volumenCaldoLHa),
    operadorNombre: f.operadorNombre ?? '',
    operadorCarnet: f.operadorCarnet ?? '',
    cultivoEspecie: f.cultivoEspecie ?? '',
    cultivoVariedad: f.cultivoVariedad ?? '',
    superficieTratadaHa: numToDraft(f.superficieTratadaHa),
    justificacion: f.justificacion ?? '',
    cantidadProducto: numToDraft(f.cantidadProducto),
    cantidadUnidad: f.cantidadUnidad ?? '',
    operadorNif: f.operadorNif ?? '',
    operadorRopo: f.operadorRopo ?? '',
    equipoDescripcion: f.equipoDescripcion ?? '',
    equipoRoma: f.equipoRoma ?? '',
    eficacia: f.eficacia ?? '',
    asesorNombre: f.asesorNombre ?? '',
    asesorNif: f.asesorNif ?? '',
    asesorRopo: f.asesorRopo ?? '',
    asesorFechaValidacion: f.asesorFechaValidacion ?? '',
    siexEnfermedad: problematicaOf(f, 'enfermedad'),
    siexPlaga: problematicaOf(f, 'plaga'),
    siexMalaHierba: problematicaOf(f, 'mala_hierba'),
    siexRegulador: problematicaOf(f, 'regulador'),
    siexJustificacion: f.siexJustificacion ?? [],
    siexTipoProducto: codigoList(f.siexTipoProducto),
    siexUnidad: codigoList(f.siexUnidad),
    siexEficacia: codigoList(f.siexEficacia),
    siexEstadoFenologico: codigoList(f.siexEstadoFenologico),
  };
}

function problematicaOf(f: Fitosanitario, tipo: SiexProblematicaTipo): number[] {
  return (f.siexProblematica ?? []).filter((p) => p.tipo === tipo).map((p) => p.codigo);
}

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function orNull(s: string): string | null {
  const t = s.trim();
  return t.length > 0 ? t : null;
}

export interface FitosanitarioParseResult {
  value?: Fitosanitario;
  error?: string;
}

// Strict on required fields and on the format of anything the user typed;
// CDE fields may stay empty here (the CDE export is what demands them).
export function parseFitosanitarioDraft(
  d: FitosanitarioDraft,
): FitosanitarioParseResult {
  const productoComercial = d.productoComercial.trim();
  const numeroRegistro = d.numeroRegistro.trim();
  const plagaObjetivo = d.plagaObjetivo.trim();

  if (productoComercial.length === 0) {
    return { error: 'Indica el producto comercial.' };
  }
  if (numeroRegistro.length === 0) {
    return { error: 'Indica el nº de registro del producto.' };
  }
  if (plagaObjetivo.length === 0) {
    return { error: 'Indica la plaga / enfermedad objetivo.' };
  }

  const dosis = parseEsNumber(d.dosis);
  if (dosis === null || dosis <= 0) {
    return { error: 'Dosis inválida (mayor que 0).' };
  }
  if (d.dosisUnidad === '') {
    return { error: 'Elige la unidad de la dosis.' };
  }

  const plazo = parseEsNumber(d.plazoSeguridadDias);
  if (plazo === null || plazo < 0 || !Number.isInteger(plazo) || plazo > 365) {
    return { error: 'Plazo de seguridad inválido (días entre 0 y 365).' };
  }

  let volumenCaldoLHa: number | null = null;
  if (d.volumenCaldoLHa.trim().length > 0) {
    const v = parseEsNumber(d.volumenCaldoLHa);
    if (v === null || v <= 0) {
      return { error: 'Volumen de caldo inválido (L/ha mayor que 0).' };
    }
    volumenCaldoLHa = v;
  }

  let superficieTratadaHa: number | null = null;
  if (d.superficieTratadaHa.trim().length > 0) {
    const v = parseEsNumber(d.superficieTratadaHa);
    if (v === null || v <= 0) {
      return { error: 'Superficie tratada inválida (hectáreas mayor que 0).' };
    }
    superficieTratadaHa = v;
  }

  let cantidadProducto: number | null = null;
  if (d.cantidadProducto.trim().length > 0) {
    const v = parseEsNumber(d.cantidadProducto);
    if (v === null || v <= 0) {
      return { error: 'Cantidad de producto inválida (mayor que 0).' };
    }
    cantidadProducto = v;
  }
  if ((cantidadProducto === null) !== (d.cantidadUnidad === '')) {
    return {
      error:
        cantidadProducto === null
          ? 'Indica la cantidad de producto o quita la unidad.'
          : 'Elige la unidad de la cantidad de producto (kg o L).',
    };
  }

  const operadorNif = orNull(d.operadorNif)?.toUpperCase() ?? null;
  if (operadorNif !== null && !NIF_RE.test(operadorNif)) {
    return { error: 'NIF del aplicador con formato inválido.' };
  }
  const asesorNif = orNull(d.asesorNif)?.toUpperCase() ?? null;
  if (asesorNif !== null && !NIF_RE.test(asesorNif)) {
    return { error: 'NIF del asesor con formato inválido.' };
  }
  const asesorFechaValidacion = orNull(d.asesorFechaValidacion);
  if (
    asesorFechaValidacion !== null &&
    !/^\d{4}-\d{2}-\d{2}$/.test(asesorFechaValidacion)
  ) {
    return { error: 'Fecha de validación del asesor inválida (YYYY-MM-DD).' };
  }

  const value: Fitosanitario = {
    productoComercial,
    numeroRegistro,
    materiaActiva: orNull(d.materiaActiva),
    dosis,
    dosisUnidad: d.dosisUnidad,
    plagaObjetivo,
    plazoSeguridadDias: plazo,
    volumenCaldoLHa,
    operadorNombre: orNull(d.operadorNombre),
    operadorCarnet: orNull(d.operadorCarnet),
    cultivoEspecie: orNull(d.cultivoEspecie),
    cultivoVariedad: orNull(d.cultivoVariedad),
    superficieTratadaHa,
    justificacion: orNull(d.justificacion),
    cantidadProducto,
    cantidadUnidad: d.cantidadUnidad === '' ? null : d.cantidadUnidad,
    operadorNif,
    operadorRopo: orNull(d.operadorRopo),
    equipoDescripcion: orNull(d.equipoDescripcion),
    equipoRoma: orNull(d.equipoRoma),
    eficacia: orNull(d.eficacia),
    asesorNombre: orNull(d.asesorNombre),
    asesorNif,
    asesorRopo: orNull(d.asesorRopo),
    asesorFechaValidacion,
    ...siexFromDraft(d),
  };
  return { value };
}

/** Códigos SIEX del borrador; una lista vacía se guarda como null. */
function siexFromDraft(d: FitosanitarioDraft): Pick<
  Fitosanitario,
  | 'siexProblematica'
  | 'siexJustificacion'
  | 'siexTipoProducto'
  | 'siexUnidad'
  | 'siexEficacia'
  | 'siexEstadoFenologico'
> {
  const problematica = PROBLEMATICA_KEYS.flatMap(([tipo, key]) =>
    d[key].map((codigo) => ({ tipo, codigo })),
  );
  return {
    siexProblematica: problematica.length > 0 ? problematica : null,
    siexJustificacion: d.siexJustificacion.length > 0 ? d.siexJustificacion : null,
    siexTipoProducto: d.siexTipoProducto[0] ?? null,
    siexUnidad: d.siexUnidad[0] ?? null,
    siexEficacia: d.siexEficacia[0] ?? null,
    siexEstadoFenologico: d.siexEstadoFenologico[0] ?? null,
  };
}

interface Props {
  value: FitosanitarioDraft;
  onChange: (next: FitosanitarioDraft) => void;
  disabled?: boolean;
  /** Superficie registrada de la parcela, para ofrecerla (nunca aplicarla sola). */
  parcelaAreaHa?: number | null;
  /** Aviso cuando algún campo se ha copiado de datos previos del usuario. */
  prefillNote?: string | null;
}

function Chips<T extends string>({
  label,
  options,
  selected,
  onSelect,
  disabled,
}: {
  label: string;
  options: readonly T[];
  selected: T | '';
  onSelect: (v: T) => void;
  disabled?: boolean;
}): JSX.Element {
  return (
    <View style={styles.chipsWrap}>
      <Text style={styles.unitLabel}>{label}</Text>
      <View style={styles.chipsRow}>
        {options.map((u) => (
          <Chip
            key={u}
            label={u}
            selected={u === selected}
            onPress={() => !disabled && onSelect(u)}
            onCard
          />
        ))}
      </View>
    </View>
  );
}

export function FitosanitarioFields({
  value,
  onChange,
  disabled,
  parcelaAreaHa,
  prefillNote,
}: Props): JSX.Element {
  const cat = useSiexCatalogos();

  function patch<K extends keyof FitosanitarioDraft>(
    key: K,
    next: FitosanitarioDraft[K],
  ): void {
    onChange({ ...value, [key]: next });
  }

  const field = (
    key: StringDraftKey,
    label: string,
    extra: Partial<ComponentProps<typeof TextField>> = {},
  ) => (
    <TextField
      label={label}
      value={value[key]}
      onChangeText={(t) => patch(key, t as never)}
      editable={!disabled}
      {...extra}
    />
  );

  const multiline = { multiline: true } as const;
  const areaText =
    parcelaAreaHa != null ? String(parcelaAreaHa).replace('.', ',') : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.intro}>
        <MaterialCommunityIcons name="information-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.introText}>
          * = obligatorio para guardar. CDE = obligatorio para exportar al
          Cuaderno Digital de Explotación (RD 1311/2012 y Orden APA/204/2023).
          Puedes guardar sin los datos CDE y completarlos después.
        </Text>
      </View>

      <FormSection icon="spray" title="Producto y plaga">
        {field('productoComercial', 'Producto comercial *', {
          placeholder: 'Nombre que figura en la etiqueta',
        })}
        {field('numeroRegistro', 'Nº de registro del producto *', {
          autoCapitalize: 'characters',
          placeholder: 'Registro de Productos Fitosanitarios',
        })}
        {field('materiaActiva', 'Materia activa · CDE', {
          placeholder: 'Según la etiqueta',
        })}
        {field('dosis', 'Dosis *', { keyboardType: 'decimal-pad' })}
        <Chips
          label="Unidad de dosis *"
          options={FITOSANITARIO_DOSIS_UNITS}
          selected={value.dosisUnidad}
          onSelect={(u) => patch('dosisUnidad', u)}
          disabled={disabled}
        />
        {field('plagaObjetivo', 'Plaga / enfermedad a controlar *')}
        {field('justificacion', 'Justificación de la actuación · CDE', {
          ...multiline,
          placeholder: 'Por qué se trata (observación, umbral, aviso…)',
        })}
        {field('plazoSeguridadDias', 'Plazo de seguridad (días) *', {
          keyboardType: 'number-pad',
          icon: 'timer-sand',
        })}
        {field('volumenCaldoLHa', 'Volumen de caldo (L/ha), opcional', {
          keyboardType: 'decimal-pad',
        })}
      </FormSection>

      <FormSection icon="sprout" title="Cultivo y superficie">
        {prefillNote ? (
          <View style={styles.prefill}>
            <MaterialCommunityIcons name="history" size={16} color="#7A5000" />
            <Text style={styles.prefillText}>{prefillNote}</Text>
          </View>
        ) : null}
        {field('cultivoEspecie', 'Cultivo (especie) · CDE')}
        {field('cultivoVariedad', 'Variedad · CDE')}
        {field('superficieTratadaHa', 'Superficie tratada (ha) · CDE', {
          keyboardType: 'decimal-pad',
          icon: 'ruler-square',
        })}
        {areaText && value.superficieTratadaHa.trim() === '' && !disabled ? (
          <Pressable
            onPress={() => patch('superficieTratadaHa', areaText)}
            accessibilityRole="button"
            style={styles.linkAction}
          >
            <MaterialCommunityIcons name="arrow-collapse-down" size={16} color={theme.colors.primary} />
            <Text style={styles.linkText}>Se trató la parcela entera: usar {areaText} ha</Text>
          </Pressable>
        ) : null}
      </FormSection>

      <FormSection icon="flask-outline" title="Cantidad de producto utilizada">
        {field('cantidadProducto', 'Cantidad total · CDE', {
          keyboardType: 'decimal-pad',
        })}
        <Chips
          label="Unidad · CDE"
          options={CANTIDAD_UNIDADES}
          selected={value.cantidadUnidad}
          onSelect={(u) => patch('cantidadUnidad', u)}
          disabled={disabled}
        />
      </FormSection>

      <FormSection icon="account-hard-hat" title="Aplicador">
        {field('operadorNombre', 'Nombre y apellidos o razón social · CDE', { icon: 'account-outline' })}
        {field('operadorNif', 'NIF · CDE', { autoCapitalize: 'characters', icon: 'card-account-details-outline' })}
        {field('operadorRopo', 'Nº de inscripción ROPO · CDE', {
          autoCapitalize: 'characters',
        })}
        {field('operadorCarnet', 'Nº carné de aplicador, opcional', {
          autoCapitalize: 'characters',
        })}
      </FormSection>

      <FormSection icon="tractor" title="Equipo de aplicación">
        {field('equipoDescripcion', 'Equipo (tipo, marca, modelo) · CDE')}
        {field('equipoRoma', 'Nº inscripción ROMA, si lo tiene', {
          autoCapitalize: 'characters',
        })}
      </FormSection>

      <FormSection icon="check-circle-outline" title="Resultado">
        {field('eficacia', 'Valoración de la eficacia · CDE', {
          ...multiline,
          placeholder: 'Puedes rellenarlo días después del tratamiento',
        })}
      </FormSection>

      <FormSection
        icon="account-tie"
        title="Asesor (solo si interviene)"
        hint="Si rellenas un dato del asesor, el CDE exige los cuatro."
      >
        {field('asesorNombre', 'Nombre y apellidos o razón social')}
        {field('asesorNif', 'NIF', { autoCapitalize: 'characters' })}
        {field('asesorRopo', 'Código ROPO', { autoCapitalize: 'characters' })}
        {field('asesorFechaValidacion', 'Fecha de validación (AAAA-MM-DD)', {
          autoCapitalize: 'none',
          keyboardType: 'numbers-and-punctuation',
          icon: 'calendar',
        })}
      </FormSection>

      <FormSection
        icon="bank-outline"
        title="Códigos oficiales (Junta)"
        hint="Necesarios para enviar el tratamiento al Cuaderno Digital por internet. Puedes guardar sin ellos."
      >
        <Text style={styles.unitLabel}>Problemática (al menos una)</Text>
        {PROBLEMATICA_KEYS.map(([tipo, key]) => (
          <CatalogPicker
            key={key}
            label={PROBLEMATICA_LABELS[tipo]}
            items={cat.catalogos?.[tipo] ?? []}
            value={value[key]}
            onChange={(v) => !disabled && patch(key, v)}
            multiple
            loading={cat.loading}
            emptyText={cat.emptyText}
          />
        ))}
        <CatalogPicker
          label="Justificación de la actuación"
          items={cat.catalogos?.justificacion ?? []}
          value={value.siexJustificacion}
          onChange={(v) => !disabled && patch('siexJustificacion', v)}
          multiple
          loading={cat.loading}
          emptyText={cat.emptyText}
        />
        <CatalogPicker
          label="Tipo de producto"
          items={cat.catalogos?.tipo_producto ?? []}
          value={value.siexTipoProducto}
          onChange={(v) => !disabled && patch('siexTipoProducto', v)}
          loading={cat.loading}
          emptyText={cat.emptyText}
        />
        <CatalogPicker
          label="Unidad del producto"
          items={cat.catalogos?.unidad ?? []}
          value={value.siexUnidad}
          onChange={(v) => !disabled && patch('siexUnidad', v)}
          loading={cat.loading}
          emptyText={cat.emptyText}
        />
        <CatalogPicker
          label="Eficacia"
          items={cat.catalogos?.eficacia ?? []}
          value={value.siexEficacia}
          onChange={(v) => !disabled && patch('siexEficacia', v)}
          loading={cat.loading}
          emptyText={cat.emptyText}
        />
        <CatalogPicker
          label="Estado fenológico"
          items={cat.catalogos?.estado_fenologico ?? []}
          value={value.siexEstadoFenologico}
          onChange={(v) => !disabled && patch('siexEstadoFenologico', v)}
          optional
          loading={cat.loading}
          emptyText={cat.emptyText}
        />
      </FormSection>
    </View>
  );
}

const PROBLEMATICA_LABELS: Record<SiexProblematicaTipo, string> = {
  enfermedad: 'Enfermedades',
  plaga: 'Plagas',
  mala_hierba: 'Malas hierbas',
  regulador: 'Reguladores y otros',
};

/** Carga los catálogos oficiales una vez por formulario (con caché offline). */
function useSiexCatalogos(): {
  catalogos: SiexCatalogos | null;
  loading: boolean;
  emptyText: string;
} {
  const [catalogos, setCatalogos] = useState<SiexCatalogos | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    catalogosService
      .getSiex()
      .then((r) => alive && setCatalogos(r.data.catalogos))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);
  return {
    catalogos,
    loading,
    emptyText: failed
      ? 'No se han podido cargar los catálogos oficiales (¿sin conexión?).'
      : 'Catálogos oficiales sin cargar',
  };
}

const styles = StyleSheet.create({
  wrap: { marginTop: theme.spacing.sm },
  intro: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(62, 82, 25, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  introText: {
    ...typography.body,
    flex: 1,
    color: theme.colors.text,
    fontSize: 12,
    lineHeight: 17,
  },
  prefill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FFF3CD',
    borderRadius: theme.radius.sm,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  prefillText: {
    ...typography.body,
    flex: 1,
    color: '#5A4200',
    fontSize: 12,
  },
  linkAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  linkText: {
    ...typography.bodyMedium,
    color: theme.colors.primary,
    fontSize: 13,
  },
  chipsWrap: { marginTop: -theme.spacing.xs, marginBottom: theme.spacing.md },
  unitLabel: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginBottom: theme.spacing.xs,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
});
