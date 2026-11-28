import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { IconCircle, IconName } from '@/components/IconCircle';
import { OfflineBadge } from '@/components/OfflineBadge';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { fetchFincaStats, FincaStats } from '@/services/dashboardStats.service';
import {
  fetchFincaFinanceStats,
  filterFinanceStatsYearToDate,
  FincaFinanceStats,
} from '@/services/fincaFinanceStats.service';
import { Finca, fincasService } from '@/services/fincas.service';
import { PARCELA_STALE_DAYS } from '@/services/parcelaStats.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'FincasList'>;

/**
 * Per-finca stats are tri-state: absent from the map (still loading), null
 * (failed — rendered as "—" instead of blocking the whole list on a single
 * misbehaving finca) or the populated object. Stats and finance are fetched
 * separately because they hit different endpoints with different failure
 * modes — one going down shouldn't blank the other.
 *
 * The cross-finca summary (totals, pending tickets, stale parcelas, recent
 * activity) lives on Home; this screen is just the list of fincas.
 */
type StatsState = FincaStats | null;
type FinanceState = FincaFinanceStats | null;

const ROL_LABEL: Record<Finca['role'], string> = {
  owner: 'Propietario',
  worker: 'Trabajador',
};

function fmtEur(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} €`;
}

function fmtDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/** Runs `fetcher` once per finca in parallel; each result lands in its own slot. */
function useFanOut<T>(
  fincas: Finca[],
  fetcher: (fincaId: string) => Promise<T>,
): Map<string, T | null> {
  const [byFinca, setByFinca] = useState<Map<string, T | null>>(new Map());
  useEffect(() => {
    let cancelled = false;
    setByFinca(new Map());
    for (const f of fincas) {
      fetcher(f.id)
        .then((v) => v as T | null)
        .catch(() => null)
        .then((v) => {
          if (cancelled) return;
          setByFinca((prev) => new Map(prev).set(f.id, v));
        });
    }
    return () => {
      cancelled = true;
    };
  }, [fincas, fetcher]);
  return byFinca;
}

export function FincasListScreen({ navigation }: Props): JSX.Element {
  const [fincas, setFincas] = useState<Finca[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      setFincas(await fincasService.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando fincas');
    }
  }, []);

  // Reload on focus so newly created fincas appear without a manual pull.
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      void load();
    });
    void load().finally(() => setLoading(false));
    return unsub;
  }, [load, navigation]);

  const statsByFinca = useFanOut<StatsState>(fincas, fetchFincaStats);
  const financeByFinca = useFanOut<FinanceState>(fincas, fetchFincaFinanceStats);

  const ytdBalanceByFinca = useMemo(() => {
    const m = new Map<string, number>();
    for (const [id, fin] of financeByFinca) {
      if (fin) m.set(id, filterFinanceStatsYearToDate(fin).balance);
    }
    return m;
  }, [financeByFinca]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Mis fincas</Text>
        <Text style={styles.subtitle}>
          {fincas.length === 1 ? '1 finca' : `${fincas.length} fincas`}
        </Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* Offline sync indicator: renders nothing when the queue is empty. */}
      <OfflineBadge onPressDetail={() => navigation.navigate('Settings')} />

      <FlatList
        data={fincas}
        keyExtractor={(f) => f.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <IconCircle name="barn" size={64} />
            <Text style={styles.emptyText}>
              Aún no tienes fincas. Pulsa «Nueva finca» para crear la primera.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <FincaCard
            finca={item}
            stats={statsByFinca.get(item.id)}
            statsLoaded={statsByFinca.has(item.id)}
            ytdBalance={ytdBalanceByFinca.get(item.id) ?? null}
            financeLoaded={financeByFinca.has(item.id)}
            onPress={() =>
              navigation.navigate('FincaDetail', {
                fincaId: item.id,
                fincaName: item.name,
              })
            }
          />
        )}
      />

      <Button
        title="Nueva finca"
        onPress={() => navigation.navigate('CreateFinca')}
        style={styles.newButton}
      />
    </Screen>
  );
}

// ---------- Sub-components ----------

function FincaCard({
  finca,
  stats,
  statsLoaded,
  ytdBalance,
  financeLoaded,
  onPress,
}: {
  finca: Finca;
  stats: StatsState | undefined;
  statsLoaded: boolean;
  ytdBalance: number | null;
  financeLoaded: boolean;
  onPress: () => void;
}): JSX.Element {
  const isOwner = finca.role === 'owner';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardHeader}>
        <IconCircle name="barn" size={44} />
        <View style={styles.cardTitleBox}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {finca.name}
          </Text>
          <View style={styles.roleRow}>
            <Icon
              name={isOwner ? 'account-tie' : 'account-hard-hat'}
              size={13}
              color={theme.colors.textMuted}
            />
            <Text style={styles.roleText}>{ROL_LABEL[finca.role]}</Text>
          </View>
        </View>
        <Icon name="chevron-right" size={22} color={theme.colors.textMuted} />
      </View>

      <View style={styles.statsRow}>
        <MiniStat
          icon="map-marker-radius"
          label="Parcelas"
          value={stats ? String(stats.parcelasCount) : null}
          loading={!statsLoaded}
        />
        <MiniStat
          icon="sprout"
          label="Act. 30 días"
          value={stats ? String(stats.recentActividadesCount) : null}
          loading={!statsLoaded}
        />
        <MiniStat
          icon="receipt-text-outline"
          label="Tickets pend."
          value={stats ? String(stats.pendingTicketsCount) : null}
          loading={!statsLoaded}
          alert={!!stats && stats.pendingTicketsCount > 0}
        />
      </View>

      <View style={styles.footer}>
        <FooterItem
          icon="cash-multiple"
          label="Balance año"
          value={ytdBalance !== null ? fmtEur(ytdBalance) : null}
          loading={!financeLoaded}
          alert={ytdBalance !== null && ytdBalance < 0}
        />
        <FooterItem
          icon="calendar-check-outline"
          label="Última actividad"
          // Stats only cover the last PARCELA_STALE_DAYS days, so "none" must say so.
          value={
            stats
              ? stats.lastActividadAt
                ? fmtDate(stats.lastActividadAt)
                : `Ninguna en ${PARCELA_STALE_DAYS} días`
              : null
          }
          loading={!statsLoaded}
        />
      </View>
    </Pressable>
  );
}

function MiniStat({
  icon,
  label,
  value,
  loading,
  alert,
}: {
  icon: IconName;
  label: string;
  value: string | null;
  loading: boolean;
  alert?: boolean;
}): JSX.Element {
  const color = alert ? theme.colors.danger : theme.colors.primary;
  return (
    <View style={styles.miniStat}>
      <Icon name={icon} size={18} color={color} />
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.textMuted} />
      ) : (
        <Text style={[styles.miniValue, alert ? { color } : null]}>{value ?? '—'}</Text>
      )}
      <Text style={styles.miniLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function FooterItem({
  icon,
  label,
  value,
  loading,
  alert,
}: {
  icon: IconName;
  label: string;
  value: string | null;
  loading: boolean;
  alert?: boolean;
}): JSX.Element {
  return (
    <View style={styles.footerItem}>
      <Icon name={icon} size={16} color={theme.colors.textMuted} />
      <View style={styles.flex}>
        <Text style={styles.footerLabel}>{label}</Text>
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.textMuted} style={styles.footerSpinner} />
        ) : (
          <Text
            style={[styles.footerValue, alert ? { color: theme.colors.danger } : null]}
            numberOfLines={1}
          >
            {value ?? '—'}
          </Text>
        )}
      </View>
    </View>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },

  header: { marginBottom: theme.spacing.md },
  title: {
    ...typography.display,
    fontSize: 28,
    color: theme.colors.text,
  },
  subtitle: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  error: {
    color: theme.colors.danger,
    marginBottom: theme.spacing.md,
  },

  list: { gap: theme.spacing.md, paddingBottom: theme.spacing.md },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  cardTitleBox: { flex: 1, minWidth: 0 },
  cardTitle: {
    ...typography.headline,
    fontSize: 18,
    color: theme.colors.text,
  },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  roleText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.textMuted,
  },

  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  miniStat: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.sm,
    paddingVertical: theme.spacing.sm,
    gap: 2,
  },
  miniValue: {
    ...typography.display,
    fontSize: 18,
    color: theme.colors.text,
  },
  miniLabel: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.textMuted,
  },

  footer: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  footerItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  footerLabel: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  footerValue: {
    ...typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.text,
  },
  footerSpinner: { alignSelf: 'flex-start' },

  empty: { alignItems: 'center', marginTop: theme.spacing.xl, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
  newButton: { marginTop: theme.spacing.sm },
});
