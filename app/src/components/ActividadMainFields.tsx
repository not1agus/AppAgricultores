import { StyleSheet, Text, View } from 'react-native';

import { ACTIVIDAD_ICONS } from '@/components/actividadIcons';
import { Chip } from '@/components/Chip';
import { FormSection } from '@/components/FormSection';
import { TextField } from '@/components/TextField';
import {
  ACTIVIDAD_TYPE_LABELS,
  ACTIVIDAD_TYPES,
  ActividadType,
} from '@/services/actividades.service';
import type { Campana } from '@/services/campanas.service';
import type { Parcela } from '@/services/parcelas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Campos comunes de crear / editar actividad: dónde (parcela, sólo al
 * crear), qué (tipo de labor), campaña opcional y fecha / coste / notas.
 */
export function ActividadMainFields({
  parcelas,
  parcelaId,
  onParcela,
  type,
  onType,
  campanas,
  campanaId,
  onCampana,
  performedAt,
  onPerformedAt,
  costEur,
  onCostEur,
  description,
  onDescription,
}: {
  /** Omitido al editar: la parcela de una actividad no se cambia aquí. */
  parcelas?: Parcela[];
  parcelaId?: string | null;
  onParcela?: (id: string) => void;
  type: ActividadType;
  onType: (t: ActividadType) => void;
  campanas: Campana[];
  campanaId: string | null;
  onCampana: (id: string | null) => void;
  performedAt: string;
  onPerformedAt: (v: string) => void;
  costEur: string;
  onCostEur: (v: string) => void;
  description: string;
  onDescription: (v: string) => void;
}): JSX.Element {
  return (
    <>
      <FormSection icon="sprout" title="Labor">
        {parcelas && onParcela ? (
          <>
            <Text style={styles.label}>Parcela</Text>
            <View style={styles.chips}>
              {parcelas.map((p) => (
                <Chip
                  key={p.id}
                  icon="map-marker-radius"
                  label={p.name}
                  selected={p.id === parcelaId}
                  onPress={() => onParcela(p.id)}
                  onCard
                />
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.label}>Tipo</Text>
        <View style={styles.chips}>
          {ACTIVIDAD_TYPES.map((t) => (
            <Chip
              key={t}
              icon={ACTIVIDAD_ICONS[t]}
              label={ACTIVIDAD_TYPE_LABELS[t]}
              selected={t === type}
              onPress={() => onType(t)}
              onCard
            />
          ))}
        </View>

        {/* Campaña — optional tag ("in which harvest season was this
            done"). Only shown when the finca actually has campañas. */}
        {campanas.length > 0 ? (
          <>
            <Text style={styles.label}>Campaña, opcional</Text>
            <View style={styles.chips}>
              <Chip
                label="Ninguna"
                selected={campanaId === null}
                onPress={() => onCampana(null)}
                onCard
              />
              {campanas.map((c) => (
                <Chip
                  key={c.id}
                  icon="calendar-range"
                  label={c.name}
                  selected={c.id === campanaId}
                  onPress={() => onCampana(c.id)}
                  onCard
                />
              ))}
            </View>
          </>
        ) : null}
      </FormSection>

      <FormSection icon="calendar-edit" title="Fecha, coste y notas">
        <TextField
          label="Fecha (AAAA-MM-DD)"
          icon="calendar"
          value={performedAt}
          onChangeText={onPerformedAt}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
        <TextField
          label="Coste (€), opcional"
          icon="currency-eur"
          value={costEur}
          onChangeText={onCostEur}
          keyboardType="decimal-pad"
          placeholder="Ej. 120,50"
        />
        <TextField
          label="Notas, opcional"
          icon="text-box-outline"
          value={description}
          onChangeText={onDescription}
          placeholder="Observaciones de campo…"
          multiline
          numberOfLines={4}
        />
      </FormSection>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginBottom: theme.spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
});
