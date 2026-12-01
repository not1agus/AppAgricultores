import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Tarjeta protagonista de balance: cifra grande sobre el degradado de
 * DESIGN.md (primary → primaryContainer a 135°) e ingresos/gastos debajo.
 * Las cifras llegan ya formateadas; `value` null muestra "—".
 */
export function BalanceHero({
  label,
  value,
  ingresos,
  gastos,
  hint,
}: {
  label: string;
  value: string | null;
  ingresos: string | null;
  gastos: string | null;
  hint?: string;
}): JSX.Element {
  return (
    <LinearGradient
      colors={[theme.colors.primary, theme.colors.primaryContainer]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.hero}
    >
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
        {value ?? '—'}
      </Text>
      <View style={styles.split}>
        <Figure icon="trending-up" label="Ingresos" value={ingresos} />
        <Figure icon="trending-down" label="Gastos" value={gastos} />
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </LinearGradient>
  );
}

function Figure({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string | null;
}): JSX.Element {
  return (
    <View style={styles.figure}>
      <View style={styles.figureLabelRow}>
        <MaterialCommunityIcons name={icon} size={14} color="rgba(255, 255, 255, 0.8)" />
        <Text style={styles.figureLabel}>{label}</Text>
      </View>
      {/* Sin truncar: una cifra cortada es peor que una que salta de línea. */}
      <Text style={styles.figureValue}>{value ?? '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  label: {
    ...typography.label,
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 14,
  },
  value: {
    ...typography.display,
    color: theme.colors.primaryText,
    fontSize: 36,
    marginTop: theme.spacing.xs,
  },
  split: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  figure: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: theme.radius.sm,
    padding: theme.spacing.sm,
  },
  figureLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  figureLabel: {
    ...typography.label,
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
  },
  figureValue: {
    ...typography.headline,
    color: theme.colors.primaryText,
    fontSize: 15,
    marginTop: 2,
  },
  hint: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12,
    marginTop: theme.spacing.sm,
  },
});
