import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BalanceHero } from '@/components/BalanceHero';
import { Chip } from '@/components/Chip';
import { IconCircle, IconName } from '@/components/IconCircle';
import { MiniStat } from '@/components/MiniStat';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import type { MainStackParamList } from '@/navigation/types';
import { Campana, campanasService } from '@/services/campanas.service';
import {
  CampanaSummary,
  transaccionesService,
} from '@/services/transacciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'CampanasList'>;

interface Row {
  campana: Campana;
  summary: CampanaSummary | null;
}

/**
 * Time-based mental-model buckets, derived from start/end dates against
 * today. We deliberately avoid baking a "status" column into the backend:
 * a campaign's bucket changes purely as the calendar advances, not as
 * the user does anything. Computing it client-side keeps the data model
 * simple and the UI accurate even if the device clock crosses midnight
 * mid-session.
 */
type Bucket = 'all' | 'active' | 'upcoming' | 'closed';

const BUCKET_LABEL: Record<Exclude<Bucket, 'all'>, string> = {
  active: 'Activa',
  upcoming: 'Próxima',
  closed: 'Cerrada',
};

/** Display priority when bucket = 'all': what the user most likely wants
 * to look at first. Activas now > about to start > already wrapped. */
const BUCKET_PRIORITY: Record<Exclude<Bucket, 'all'>, number> = {
  active: 0,
  upcoming: 1,
  closed: 2,
};

function todayIso(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function campanaBucket(
  c: Campana,
  today: string,
): Exclude<Bucket, 'all'> {
  if (today < c.startDate) return 'upcoming';
  // An open-ended campaign (no endDate) is never "closed" — it stays
  // active until the grower fills in the end date.
  if (c.endDate !== null && today > c.endDate) return 'closed';
  return 'active';
}

/** 0 decimals on the list/dashboard surfaces — matches FincasListScreen
 * and CampanaDetail's headline cards. The 2-decimal version is reserved
 * for transaction detail rows where the cents matter. */
function fmtEur(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} €`;
}

interface CampanasStats {
  total: number;
  active: number;
  upcoming: number;
  closed: number;
  /** Sum of balance across campañas for which the summary fetch succeeded.
   * Tracked separately so the UI can flag a partial sum when some
   * summaries failed instead of silently undercounting. */
  totalBalance: number;
  totalBalanceCount: number;
  totalIngresos: number;
  totalGastos: number;
}

function computeStats(rows: Row[], today: string): CampanasStats {
  let active = 0;
  let upcoming = 0;
  let closed = 0;
  let totalBalance = 0;
  let totalBalanceCount = 0;
  let totalIngresos = 0;
  let totalGastos = 0;
  for (const r of rows) {
    const b = campanaBucket(r.campana, today);
    if (b === 'active') active += 1;
    else if (b === 'upcoming') upcoming += 1;
    else closed += 1;
    if (r.summary !== null) {
      totalBalance += r.summary.balance;
      totalIngresos += r.summary.totalIngresos;
      totalGastos += r.summary.totalGastos;
      totalBalanceCount += 1;
    }
  }
  return {
    total: rows.length,
    active,
    upcoming,
    closed,
    totalBalance,
    totalBalanceCount,
    totalIngresos,
    totalGastos,
  };
}

export function CampanasListScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const campanas = await campanasService.listByFinca(fincaId);
      // Resolve summaries in parallel; on per-campaña failure keep null so
      // the list still renders the rest. The aggregate card surfaces the
      // partial-sum case.
      const summaries = await Promise.all(
        campanas.map((c) =>
          transaccionesService.summary(c.id).catch(() => null),
        ),
      );
      setRows(
        campanas.map((c, i) => ({ campana: c, summary: summaries[i] ?? null })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando campañas');
    }
  }, [fincaId]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      void load();
    });
    void load().finally(() => setLoading(false));
    return unsub;
  }, [load, navigation]);

  // today is captured once per render. The list won't re-bucket if the
  // user keeps the screen open across midnight, but the next focus event
  // refreshes everything anyway — not worth the timer plumbing.
  const today = useMemo(() => todayIso(), []);

  const stats = useMemo(() => computeStats(rows, today), [rows, today]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (bucket !== 'all' && campanaBucket(r.campana, today) !== bucket) {
        return false;
      }
      if (q.length > 0 && !r.campana.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    // Sort: when the user has chosen a specific bucket, just startDate
    // desc within it. When showing 'all', interleave by bucket priority
    // (active first, then upcoming, then closed) so the surface answers
    // the implicit "what's relevant now?" before the historical record.
    // id tiebreak keeps the order stable across reloads.
    return [...filtered].sort((a, b) => {
      if (bucket === 'all') {
        const ap = BUCKET_PRIORITY[campanaBucket(a.campana, today)];
        const bp = BUCKET_PRIORITY[campanaBucket(b.campana, today)];
        if (ap !== bp) return ap - bp;
      }
      if (a.campana.startDate > b.campana.startDate) return -1;
      if (a.campana.startDate < b.campana.startDate) return 1;
      return a.campana.id < b.campana.id
        ? -1
        : a.campana.id > b.campana.id
          ? 1
          : 0;
    });
  }, [rows, bucket, search, today]);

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

  // Differentiated empty states so the user knows whether to clear a
  // filter, clear the search, or actually create a campaign — one
  // generic "vacío" message hides which lever to pull.
  const hasFilter = bucket !== 'all' || search.trim().length > 0;
  const emptyText =
    rows.length === 0
      ? 'Aún no hay campañas. Crea una para empezar a registrar transacciones.'
      : search.trim().length > 0 && visible.length === 0
        ? `Ninguna campaña coincide con "${search.trim()}".`
        : hasFilter && visible.length === 0
          ? 'Ninguna campaña coincide con el filtro seleccionado.'
          : '';

  const balancePartial =
    stats.totalBalanceCount > 0 && stats.totalBalanceCount < stats.total;

  return (
    <Screen>
      <FlatList
        data={visible}
        keyExtractor={(r) => r.campana.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        // Element, not component: keeps the search input focused while typing.
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <View style={styles.flex}>
                <Text style={styles.title}>Campañas</Text>
                <Text style={styles.subtitle}>
                  {stats.total === 1 ? '1 campaña' : `${stats.total} campañas`}
                </Text>
              </View>
              <PillButton
                icon="plus"
                label="Nueva"
                variant="primary"
                onPress={() => navigation.navigate('CreateCampana', { fincaId })}
              />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {rows.length > 0 ? (
              <>
                <BalanceHero
                  label="Balance de todas las campañas"
                  value={stats.totalBalanceCount === 0 ? null : fmtEur(stats.totalBalance)}
                  ingresos={stats.totalBalanceCount === 0 ? null : fmtEur(stats.totalIngresos)}
                  gastos={stats.totalBalanceCount === 0 ? null : fmtEur(stats.totalGastos)}
                  hint={
                    balancePartial
                      ? `${stats.total - stats.totalBalanceCount} de ${stats.total} sin resumen disponible: balance parcial`
                      : undefined
                  }
                />

                <View style={styles.statsRow}>
                  <MiniStat icon="play-circle-outline" label="Activas" value={String(stats.active)} />
                  <MiniStat icon="calendar-clock" label="Próximas" value={String(stats.upcoming)} />
                  <MiniStat icon="check-circle-outline" label="Cerradas" value={String(stats.closed)} />
                </View>

                <SearchField value={search} onChangeText={setSearch} placeholder="Buscar por nombre" />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  <Chip
                    label={`Todas · ${stats.total}`}
                    selected={bucket === 'all'}
                    onPress={() => setBucket('all')}
                  />
                  <Chip
                    icon={BUCKET_ICON.active}
                    label={`Activas · ${stats.active}`}
                    selected={bucket === 'active'}
                    onPress={() => setBucket('active')}
                  />
                  <Chip
                    icon={BUCKET_ICON.upcoming}
                    label={`Próximas · ${stats.upcoming}`}
                    selected={bucket === 'upcoming'}
                    onPress={() => setBucket('upcoming')}
                  />
                  <Chip
                    icon={BUCKET_ICON.closed}
                    label={`Cerradas · ${stats.closed}`}
                    selected={bucket === 'closed'}
                    onPress={() => setBucket('closed')}
                  />
                </ScrollView>
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          emptyText ? (
            <View style={styles.empty}>
              <IconCircle name="calendar-blank-outline" size={64} />
              <Text style={styles.emptyText}>{emptyText}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const s = item.summary;
          const b = campanaBucket(item.campana, today);
          return (
            <Pressable
              onPress={() =>
                navigation.navigate('CampanaDetail', {
                  campanaId: item.campana.id,
                  campanaName: item.campana.name,
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <IconCircle name="calendar-range" tone={b === 'closed' ? 'neutral' : 'primary'} size={44} />
              <View style={styles.flex}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.campana.name}
                  </Text>
                  <View style={[styles.badge, BADGE_STYLE[b]]}>
                    <Icon name={BUCKET_ICON[b]} size={12} color={BADGE_TEXT[b]} />
                    <Text style={[styles.badgeText, { color: BADGE_TEXT[b] }]}>{BUCKET_LABEL[b]}</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {fmtDate(item.campana.startDate)} →{' '}
                  {item.campana.endDate ? fmtDate(item.campana.endDate) : 'en curso'}
                </Text>
                {s ? (
                  <View style={styles.balanceRow}>
                    <Text
                      style={[
                        styles.balance,
                        { color: s.balance >= 0 ? theme.colors.primary : theme.colors.danger },
                      ]}
                    >
                      {fmtEur(s.balance)}
                    </Text>
                    <Text style={styles.count}>
                      {s.count === 1 ? '1 movimiento' : `${s.count} movimientos`}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.cardMeta}>Sin resumen disponible</Text>
                )}
              </View>
              <Icon name="chevron-right" size={22} color={theme.colors.textMuted} />
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

// ---------- Styles ----------

const BUCKET_ICON: Record<Exclude<Bucket, 'all'>, IconName> = {
  active: 'play-circle-outline',
  upcoming: 'calendar-clock',
  closed: 'check-circle-outline',
};

const BADGE_STYLE: Record<Exclude<Bucket, 'all'>, { backgroundColor: string }> = {
  active: { backgroundColor: 'rgba(62, 82, 25, 0.12)' },
  upcoming: { backgroundColor: 'rgba(147, 75, 25, 0.12)' },
  closed: { backgroundColor: theme.colors.surfaceLow },
};

const BADGE_TEXT: Record<Exclude<Bucket, 'all'>, string> = {
  active: theme.colors.primary,
  upcoming: theme.colors.secondary,
  closed: theme.colors.textMuted,
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  listContent: { gap: theme.spacing.sm, paddingBottom: theme.spacing.xl },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  title: {
    ...typography.display,
    fontSize: 26,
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

  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  chipRow: {
    gap: theme.spacing.xs,
    alignItems: 'center',
    paddingBottom: theme.spacing.md,
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  cardTitle: {
    ...typography.headline,
    flex: 1,
    fontSize: 16,
    color: theme.colors.text,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  badgeText: {
    ...typography.label,
    fontSize: 11,
  },
  cardMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: 4,
  },
  balance: {
    ...typography.headline,
    fontSize: 16,
  },
  count: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
  },

  empty: { alignItems: 'center', marginTop: theme.spacing.lg, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
});
