import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Fila "etiqueta → valor" para fichas de detalle. Con `onPress` se vuelve
 * pulsable y muestra un chevron. `value` puede ser texto o un nodo (p. ej.
 * un importe con una etiqueta al lado).
 */
export function InfoRow({
  icon,
  label,
  value,
  valueColor,
  onPress,
}: {
  icon?: IconName;
  label: string;
  value: ReactNode;
  valueColor?: string;
  onPress?: () => void;
}): JSX.Element {
  const content = (
    <>
      <View style={styles.labelBox}>
        {icon ? (
          <MaterialCommunityIcons name={icon} size={16} color={theme.colors.textMuted} />
        ) : null}
        <Text style={styles.label}>{label}</Text>
      </View>
      <View style={styles.valueBox}>
        {typeof value === 'string' ? (
          <Text style={[styles.value, valueColor ? { color: valueColor } : null]}>{value}</Text>
        ) : (
          value
        )}
        {onPress ? (
          <MaterialCommunityIcons name="chevron-right" size={18} color={theme.colors.textMuted} />
        ) : null}
      </View>
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.7 },
  labelBox: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0, maxWidth: '45%' },
  label: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  valueBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  value: {
    ...typography.bodyMedium,
    flexShrink: 1,
    color: theme.colors.text,
    fontSize: 14,
    textAlign: 'right',
  },
});
