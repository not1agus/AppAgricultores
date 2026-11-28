import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Ficha de filtro seleccionable, con icono opcional. `onCard`: la ficha va
 * dentro de una tarjeta blanca, así que sin seleccionar usa el fondo tonal
 * (blanco sobre blanco no se distinguiría).
 */
export function Chip({
  icon,
  label,
  selected,
  onPress,
  onCard = false,
}: {
  icon?: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
  onCard?: boolean;
}): JSX.Element {
  const fg = selected ? theme.colors.primaryText : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, onCard && styles.onCard, selected && styles.selected]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={16}
          color={selected ? fg : theme.colors.primary}
        />
      ) : null}
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
  },
  onCard: { backgroundColor: theme.colors.surfaceLow },
  selected: { backgroundColor: theme.colors.primary },
  text: {
    ...typography.label,
    fontSize: 13,
  },
});
