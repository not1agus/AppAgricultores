import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/theme';
import { typography } from '@/typography';

/** Mensaje de error destacado: icono + texto sobre rojo suave. */
export function ErrorBox({ message }: { message: string }): JSX.Element {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <MaterialCommunityIcons name="alert-circle-outline" size={18} color={theme.colors.danger} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  text: {
    ...typography.bodyMedium,
    flex: 1,
    color: theme.colors.danger,
    fontSize: 13,
  },
});
