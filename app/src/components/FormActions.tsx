import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorBox } from '@/components/ErrorBox';
import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';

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
      {error ? <ErrorBox message={error} /> : null}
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
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  flex: { flex: 1 },
});
