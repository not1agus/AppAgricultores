import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BalanceHero } from '@/components/BalanceHero';
import { IconCircle, IconName } from '@/components/IconCircle';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import type { MainStackParamList } from '@/navigation/types';
import {
  CampanaWithSummary,
  fetchFincaFinanceStats,
  FincaFinanceStats,
} from '@/services/fincaFinanceStats.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'Rentabilidad'>;

function fmtEur(n: number): string {
  return (
    n.toLocaleString('es-ES', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }) + ' €'
  );
}

function fmtPct(n: number): string {
  return (
    n.toLocaleString('es-ES', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + ' %'
  );
}

function signed(n: number, fmt: (v: number) => string): string {
  return `${n >= 0 ? '+' : ''}${fmt(n)}`;
}

// ─── Campaign card ────────────────────────────────────────────────────────────

function CampanaCard({
  cs,
  onPress,
}: {
  cs: CampanaWithSummary;
  onPress: () => void;
}): JSX.Element {
  const { campana, summary } = cs;
  const margen =
    summary.totalIngresos > 0
      ? (summary.balance / summary.totalIngresos) * 100
      : null;
  const isOpen = campana.endDate === null;
  const positive = summary.balance >= 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.campanaCard, pressed && styles.pressed]}
    >
      <View style={styles.campanaHeader}>
        <IconCircle name="calendar-range" tone={isOpen ? 'primary' : 'neutral'} />
        <View style={styles.flex}>
          <View style={styles.campanaTitleRow}>
            <Text style={styles.campanaName} numberOfLines={1}>
              {campana.name}
            </Text>
            {isOpen ? (
              <View style={styles.activaBadge}>
                <Icon name="play-circle-outline" size={12} color={theme.colors.primary} />
                <Text style={styles.activaBadgeText}>Activa</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.campanaDate}>
            {fmtDate(campana.startDate)}
            {campana.endDate ? ` → ${fmtDate(campana.endDate)}` : ' → hoy'}
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={theme.colors.textMuted} />
      </View>

      <View style={styles.figures}>
        <Figure icon="trending-up" label="Ingresos" value={fmtEur(summary.totalIngresos)} color={theme.colors.primary} />
        <Figure icon="trending-down" label="Gastos" value={fmtEur(summary.totalGastos)} color={theme.colors.danger} />
        <Figure
          icon="scale-balance"
          label="Balance"
          value={signed(summary.balance, fmtEur)}
          color={positive ? theme.colors.primary : theme.colors.danger}
        />
        {margen !== null ? (
          <Figure
            icon="percent-outline"
            label="Margen"
            value={signed(margen, fmtPct)}
            color={margen >= 0 ? theme.colors.primary : theme.colors.danger}
          />
        ) : null}
      </View>

      {/* Share of ingresos consumed by gastos in this campaign. */}
      {summary.totalIngresos > 0 ? (
        <View style={styles.miniBarTrack}>
          <View
            style={[
              styles.miniBarFill,
              {
                width: `${Math.min((summary.totalGastos / summary.totalIngresos) * 100, 100)}%`,
              },
            ]}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

function Figure({
  icon,
  label,
  value,
  color,
}: {
  icon: IconName;
  label: string;
  value: string;
  color: string;
}): JSX.Element {
  return (
    <View style={styles.figure}>
      <View style={styles.figureLabelRow}>
        <Icon name={icon} size={13} color={theme.colors.textMuted} />
        <Text style={styles.figureLabel}>{label}</Text>
      </View>
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function RentabilidadScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { fincaId } = route.params;

  const [stats, setStats] = useState<FincaFinanceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const data = await fetchFincaFinanceStats(fincaId);
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando datos');
    }
  }, [fincaId]);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  async function onRefresh(): Promise<void> {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (error || !stats) {
    return (
      <Screen>
        <View style={styles.center}>
          <IconCircle name="chart-line" tone="neutral" size={64} />
          <Text style={styles.error}>{error ?? 'Sin datos'}</Text>
        </View>
      </Screen>
    );
  }

  const { totalIngresos, totalGastos, balance } = stats;
  const margenNeto =
    totalIngresos > 0 ? (balance / totalIngresos) * 100 : null;
  const gastoRatio =
    totalIngresos > 0 ? Math.min(totalGastos / totalIngresos, 1) : 0;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <BalanceHero
          label="Balance total acumulado"
          value={signed(balance, fmtEur)}
          ingresos={fmtEur(totalIngresos)}
          gastos={fmtEur(totalGastos)}
          hint={
            margenNeto !== null
              ? `Margen neto ${signed(margenNeto, fmtPct)}`
              : 'Sin ingresos registrados'
          }
        />

        {/* Proportion of ingresos consumed by gastos. */}
        <View style={styles.ratioPanel}>
          <View style={styles.ratioHeader}>
            <Icon name="chart-donut" size={18} color={theme.colors.primary} />
            <Text style={styles.ratioTitle}>Gastos sobre ingresos</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${gastoRatio * 100}%` }]} />
          </View>
          <Text style={styles.ratioNote}>
            {totalIngresos > 0
              ? `${fmtPct((1 - gastoRatio) * 100)} de los ingresos libre de gastos`
              : 'Sin ingresos registrados'}
          </Text>
        </View>

        <View style={styles.section}>
          <SectionTitle icon="calendar-range" title={`Por campaña (${stats.campanas.length})`} />
          {stats.campanas.length === 0 ? (
            <View style={styles.empty}>
              <IconCircle name="chart-line" size={64} />
              <Text style={styles.emptyText}>
                Crea una campaña y registra movimientos para ver el análisis de
                rentabilidad.
              </Text>
            </View>
          ) : (
            stats.campanas.map((cs) => (
              <CampanaCard
                key={cs.campana.id}
                cs={cs}
                onPress={() =>
                  navigation.navigate('CampanaDetail', {
                    campanaId: cs.campana.id,
                    campanaName: cs.campana.name,
                  })
                }
              />
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  error: { color: theme.colors.danger, textAlign: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  scroll: { paddingBottom: theme.spacing.xl },
  section: { marginTop: theme.spacing.lg },

  ratioPanel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  ratioHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  ratioTitle: {
    ...typography.headline,
    fontSize: 15,
    color: theme.colors.text,
  },
  barTrack: {
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.15)',
    marginTop: theme.spacing.md,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.danger,
  },
  ratioNote: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },

  empty: { alignItems: 'center', marginTop: theme.spacing.lg, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Campaign cards
  campanaCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  campanaHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  campanaTitleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  campanaName: {
    ...typography.headline,
    flex: 1,
    fontSize: 16,
    color: theme.colors.text,
  },
  activaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(62, 82, 25, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  activaBadgeText: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.primary,
  },
  campanaDate: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  figure: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.sm,
  },
  figureLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  figureLabel: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  figureValue: {
    ...typography.headline,
    fontSize: 15,
    marginTop: 2,
  },
  miniBarTrack: {
    height: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.15)',
    marginTop: theme.spacing.md,
    overflow: 'hidden',
  },
  miniBarFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.danger,
  },
});
