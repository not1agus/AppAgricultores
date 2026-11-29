import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Pie de formulario: el error (si hay) y los botones Cancelar / acción
 * principal. `submitLabel` e `submitIcon` cambian según el formulario
 * ("Crear" + plus, "Guardar" + disquete…).
 */
export function FormActions({
  error,
  onCancel,
  onSubmit,
  submitLabel,
  submitIcon,
  submitting = false,
  submitDisabled = false,
  cancelDisabled = false,
}: {
  error?: string | null;
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitIcon: IconName;
  submitting?: boolean;
  submitDisabled?: boolean;
  cancelDisabled?: boolean;
}): JSX.Element {
  return (
    <View>
      {error ? (
        <View style={styles.error}>
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={theme.colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button
          title="Cancelar"
          icon="close"
          variant="ghost"
          onPress={onCancel}
          disabled={cancelDisabled}
          style={styles.flex}
        />
        <Button
          title={submitLabel}
          icon={submitIcon}
          onPress={onSubmit}
          loading={submitting}
          disabled={submitDisabled}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  errorText: {
    ...typography.bodyMedium,
    flex: 1,
    color: theme.colors.danger,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  flex: { flex: 1 },
});
