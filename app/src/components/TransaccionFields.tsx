import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { FormSection } from '@/components/FormSection';
import { TextField } from '@/components/TextField';
import type { TransaccionKind } from '@/services/transacciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Quick-fill suggestions per kind. NOT validation — the backend accepts any
 * 1-80 char string. Speed shortcuts for the most common cases an olivar
 * smallholder records by hand; tapping one writes into the editable input.
 */
const INGRESO_CATEGORIES = ['Venta aceite', 'Subvención PAC', 'Ayuda', 'Otro ingreso'];
const GASTO_CATEGORIES = [
  'Almazara',
  'Fertilizante',
  'Tratamiento',
  'Mano de obra',
  'Combustible',
  'Maquinaria',
  'Otro gasto',
];

/** Sanitiza el importe en vivo: sólo dígitos y un único separador decimal
 * ("," o "."). En web `keyboardType` no limita nada y se puede pegar texto. */
function sanitizeAmountInput(raw: string): string {
  let cleaned = raw.replace(/[^0-9.,]/g, '');
  const firstSepIdx = cleaned.search(/[.,]/);
  if (firstSepIdx !== -1) {
    const before = cleaned.slice(0, firstSepIdx + 1);
    const after = cleaned.slice(firstSepIdx + 1).replace(/[.,]/g, '');
    cleaned = before + after;
  }
  return cleaned;
}

export interface TransaccionFieldsValue {
  kind: TransaccionKind;
  category: string;
  occurredAt: string;
  amountStr: string;
  description: string;
}

/** Campos comunes de crear / editar un movimiento de campaña. */
export function TransaccionFields({
  value,
  onChange,
}: {
  value: TransaccionFieldsValue;
  onChange: (patch: Partial<TransaccionFieldsValue>) => void;
}): JSX.Element {
  const suggestions = value.kind === 'ingreso' ? INGRESO_CATEGORIES : GASTO_CATEGORIES;

  function setKind(k: TransaccionKind): void {
    if (k === value.kind) return;
    // Income and expense categories are different lists: keeping e.g.
    // "Almazara" as an ingreso would add it to the balance the wrong way,
    // so switching kind clears the category and forces a new choice.
    onChange({ kind: k, category: '' });
  }

  return (
    <>
      <FormSection icon="swap-vertical" title="Tipo de movimiento">
        <View style={styles.kindRow}>
          <KindOption
            icon="trending-up"
            label="Ingreso"
            selected={value.kind === 'ingreso'}
            color={theme.colors.primary}
            onPress={() => setKind('ingreso')}
          />
          <KindOption
            icon="trending-down"
            label="Gasto"
            selected={value.kind === 'gasto'}
            color={theme.colors.danger}
            onPress={() => setKind('gasto')}
          />
        </View>
      </FormSection>

      <FormSection icon="form-textbox" title="Detalle">
        <TextField
          label="Categoría"
          icon="tag-outline"
          value={value.category}
          onChangeText={(category) => onChange({ category })}
          placeholder="Ej. Venta aceite, Almazara, Fertilizante…"
          autoCapitalize="sentences"
          maxLength={80}
        />
        <View style={styles.suggestions}>
          {suggestions.map((s) => (
            <Chip
              key={s}
              label={s}
              selected={value.category === s}
              onPress={() => onChange({ category: s })}
              onCard
            />
          ))}
        </View>
        <TextField
          label="Fecha (AAAA-MM-DD)"
          icon="calendar"
          value={value.occurredAt}
          onChangeText={(occurredAt) => onChange({ occurredAt })}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
        />
        <TextField
          label="Importe (€)"
          icon="currency-eur"
          value={value.amountStr}
          onChangeText={(t) => onChange({ amountStr: sanitizeAmountInput(t) })}
          placeholder="0,00"
          keyboardType="decimal-pad"
        />
        <TextField
          label="Descripción (opcional)"
          icon="text-box-outline"
          value={value.description}
          onChangeText={(description) => onChange({ description })}
          multiline
          numberOfLines={3}
          maxLength={2000}
        />
      </FormSection>
    </>
  );
}

function KindOption({
  icon,
  label,
  selected,
  color,
  onPress,
}: {
  icon: 'trending-up' | 'trending-down';
  label: string;
  selected: boolean;
  color: string;
  onPress: () => void;
}): JSX.Element {
  const fg = selected ? theme.colors.primaryText : color;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.kindOption,
        { backgroundColor: selected ? color : theme.colors.surfaceLow },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={fg} />
      <Text style={[styles.kindLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kindRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  kindOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: theme.radius.sm,
  },
  kindLabel: {
    ...typography.headline,
    fontSize: 15,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
});
