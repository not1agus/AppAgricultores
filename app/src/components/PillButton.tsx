import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Botón redondeado con icono. `primary` = verde sólido (acción principal de la
 * pantalla); `tonal` = fondo verde suave (acciones secundarias); `danger` =
 * rojo suave (acciones destructivas como eliminar).
 */
export function PillButton({
  icon,
  label,
  onPress,
  variant = 'tonal',
  loading = false,
  disabled = false,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'tonal' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}): JSX.Element {
  const inactive = disabled || loading;
  const fg =
    variant === 'primary'
      ? theme.colors.primaryText
      : variant === 'danger'
        ? theme.colors.danger
        : theme.colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <MaterialCommunityIcons name={icon} size={18} color={fg} />
      )}
      <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: theme.radius.pill,
  },
  primary: { backgroundColor: theme.colors.primary },
  tonal: { backgroundColor: 'rgba(62, 82, 25, 0.10)' },
  danger: { backgroundColor: 'rgba(178, 59, 59, 0.08)' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.75 },
  label: {
    ...typography.headline,
    fontSize: 14,
  },
});
