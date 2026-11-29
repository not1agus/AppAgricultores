import { StyleSheet, Text, View } from 'react-native';

import { IconCircle, IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/** Cabecera de formulario: icono, título y una línea de explicación. */
export function FormHeader({
  icon,
  title,
  subtitle,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
}): JSX.Element {
  return (
    <View style={styles.header}>
      <IconCircle name={icon} size={48} />
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  text: { flex: 1, minWidth: 0 },
  title: {
    ...typography.display,
    fontSize: 24,
    color: theme.colors.text,
  },
  subtitle: {
    ...typography.body,
    fontSize: 13,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
});
