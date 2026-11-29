import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { SectionTitle } from '@/components/SectionTitle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/** Grupo de campos de un formulario: título con icono y tarjeta blanca. */
export function FormSection({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  /** Explicación breve bajo el título (opcional). */
  hint?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <View style={styles.section}>
      <SectionTitle icon={icon} title={title} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.panel}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: theme.spacing.lg },
  hint: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: -theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
});
