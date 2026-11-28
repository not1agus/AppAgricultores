import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Dato pequeño con icono, cifra y etiqueta, sobre fondo tonal. `value` null
 * se pinta como "—" (dato no disponible); `loading` muestra un indicador.
 * `compact` usa letra más pequeña para valores de texto (p. ej. fechas).
 */
export function MiniStat({
  icon,
  label,
  value,
  loading = false,
  alert = false,
  compact = false,
}: {
  icon: IconName;
  label: string;
  value: string | null;
  loading?: boolean;
  alert?: boolean;
  compact?: boolean;
}): JSX.Element {
  const color = alert ? theme.colors.danger : theme.colors.primary;
  return (
    <View style={styles.box}>
      <MaterialCommunityIcons name={icon} size={18} color={color} />
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.textMuted} />
      ) : (
        <Text
          style={[styles.value, compact && styles.compact, alert ? { color } : null]}
          numberOfLines={1}
        >
          {value ?? '—'}
        </Text>
      )}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 4,
    gap: 2,
  },
  value: {
    ...typography.display,
    fontSize: 17,
    color: theme.colors.text,
  },
  compact: {
    ...typography.headline,
    fontSize: 13,
    lineHeight: 22,
  },
  label: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
});
