import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { IconCircle, IconName, IconTone } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Fila pulsable: icono en círculo, título, línea secundaria, un elemento
 * opcional debajo (`below`, p. ej. un importe largo que no debe quitar sitio
 * al título) o a la derecha (`right`, algo corto), y el chevron.
 * `loading` sustituye el chevron por un indicador; `disabled` la atenúa;
 * `metaLines` deja que la línea secundaria ocupe más de una línea.
 */
export function ListRow({
  icon,
  tone = 'primary',
  title,
  meta,
  metaLines = 1,
  below,
  right,
  onPress,
  loading = false,
  disabled = false,
}: {
  icon: IconName;
  tone?: IconTone;
  title: string;
  meta?: string;
  metaLines?: number;
  below?: ReactNode;
  right?: ReactNode;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}): JSX.Element {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [styles.row, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <IconCircle name={icon} tone={tone} />
      <View style={styles.main}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {meta ? (
          <Text style={styles.meta} numberOfLines={metaLines}>
            {meta}
          </Text>
        ) : null}
        {below}
      </View>
      {right}
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <MaterialCommunityIcons name="chevron-right" size={22} color={theme.colors.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  main: { flex: 1, minWidth: 0 },
  title: {
    ...typography.bodyMedium,
    color: theme.colors.text,
    fontSize: 15,
  },
  meta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
});
