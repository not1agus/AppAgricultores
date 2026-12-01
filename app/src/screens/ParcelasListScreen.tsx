import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

import { CacheBanner } from '@/components/CacheBanner';
import { IconCircle } from '@/components/IconCircle';
import { MiniStat } from '@/components/MiniStat';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { NetworkError } from '@/services/api';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import {
  aggregateParcelas,
  fetchParcelaStats,
  isParcelaStale,
  PARCELA_STALE_DAYS,
  PARCELA_STATS_WINDOW_DAYS,
  ParcelaStats,
} from '@/services/parcelaStats.service';
import type { SigpacReference } from '@/services/sigpac.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'ParcelasList'>;

/**
 * Tri-state per parcela: undefined (not yet loaded), null (loaded but the
 * fetch failed), or the populated ParcelaStats object. Mirrors the same
 * convention used in FincasListScreen so the rendering is consistent.
 */
type StatsState = ParcelaStats | null;

function formatSigpacRef(ref: SigpacReference | null): string {
  if (!ref) return 'Sin referencia SIGPAC';
  const tail = ref.recinto ? `:${ref.recinto}` : '';
  return `${ref.provincia}:${ref.municipio}:${ref.poligono}:${ref.parcela}${tail}`;
}

function fmtEur(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} €`;
}

function fmtHa(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ha`;
}

export function ParcelasListScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [statsByParcela, setStatsByParcela] = useState<
    Map<string, StatsState>
  >(new Map());
  const [statsLoading, setStatsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  const CACHE_KEY = `cache_v1_parcelas_${fincaId}`;
  const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const parcs = await parcelasService.listByFinca(fincaId);
      setParcelas(parcs);
      setFromCache(false);
      setCachedAt(null);
      try {
        await AsyncStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ parcelas: parcs, savedAt: new Date().toISOString() }),
        );
      } catch { /* best-effort */ }
    } catch (err) {
      if (err instanceof NetworkError) {
        try {
          const raw = await AsyncStorage.getItem(CACHE_KEY);
          if (raw) {
            const cached = JSON.parse(raw) as { parcelas: Parcela[]; savedAt: string };
            const age = Date.now() - new Date(cached.savedAt).getTime();
            if (age <= CACHE_MAX_AGE_MS) {
              setParcelas(cached.parcelas);
              setFromCache(true);
              setCachedAt(cached.savedAt);
              return;
            }
          }
        } catch { /* corrupted cache */ }
      }
      setError(err instanceof Error ? err.message : 'Error cargando parcelas');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fincaId]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      void load();
    });
    void load().finally(() => setLoading(false));
    return unsub;
  }, [load, navigation]);

  // Stats fan-out: same pattern as FincasListScreen — one parallel
  // `fetchParcelaStats` per parcela, each writes into its own slot so the
  // UI fills in as data arrives instead of blocking on the slowest one.
  // Failures collapse to null and render dashes.
  useEffect(() => {
    if (parcelas.length === 0) {
      setStatsByParcela(new Map());
      setStatsLoading(false);
      return;
    }
    let cancelled = false;
    setStatsLoading(true);
    setStatsByParcela(new Map());
    let pending = parcelas.length;
    for (const p of parcelas) {
      void fetchParcelaStats(p.id)
        .then((s) => {
          if (cancelled) return;
          setStatsByParcela((prev) => {
            const next = new Map(prev);
            next.set(p.id, s);
            return next;
          });
        })
        .catch(() => {
          if (cancelled) return;
          setStatsByParcela((prev) => {
            const next = new Map(prev);
            next.set(p.id, null);
            return next;
          });
        })
        .finally(() => {
          if (cancelled) return;
          pending -= 1;
          if (pending === 0) setStatsLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [parcelas]);

  const readyStats = useMemo(() => {
    const m = new Map<string, ParcelaStats>();
    for (const [id, s] of statsByParcela) {
      if (s !== null) m.set(id, s);
    }
    return m;
  }, [statsByParcela]);

  const aggregate = useMemo(
    () => aggregateParcelas(parcelas, readyStats),
    [parcelas, readyStats],
  );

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
      {fromCache && cachedAt ? <CacheBanner savedAt={cachedAt} /> : null}

      <FlatList
        data={parcelas}
        keyExtractor={(p) => p.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <View style={styles.flex}>
                <Text style={styles.title}>Parcelas</Text>
                <Text style={styles.subtitle}>
                  {parcelas.length === 1 ? '1 parcela' : `${parcelas.length} parcelas`}
                </Text>
              </View>
              <PillButton
                icon="plus"
                label="Nueva"
                variant="primary"
                onPress={() => navigation.navigate('CreateParcela', { fincaId })}
              />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {parcelas.length > 0 ? (
              <View style={styles.summary}>
                <View style={styles.statsRow}>
                  <MiniStat
                    icon="ruler-square"
                    label="Superficie"
                    value={fmtHa(aggregate.totalAreaHa)}
                  />
                  <MiniStat
                    icon="sprout"
                    label={`Act. ${PARCELA_STATS_WINDOW_DAYS} días`}
                    value={String(aggregate.totalRecentCount)}
                    loading={statsLoading}
                  />
                  <MiniStat
                    icon="cash-multiple"
                    label={`Coste ${PARCELA_STATS_WINDOW_DAYS} días`}
                    value={fmtEur(aggregate.totalRecentCostEur)}
                    loading={statsLoading}
                  />
                </View>
                {aggregate.parcelasWithoutArea > 0 ? (
                  <Text style={styles.note}>
                    {aggregate.parcelasWithoutArea} de {aggregate.totalParcelas} sin
                    superficie registrada: la superficie total es parcial.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <IconCircle name="map-marker-radius" size={64} />
            <Text style={styles.emptyText}>No hay parcelas en esta finca todavía.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const stats = statsByParcela.get(item.id);
          const hasLoaded = statsByParcela.has(item.id);
          // Only flag stale once stats load — flagging while loading would
          // briefly mark every parcela as stale and flicker as data arrives.
          const stale = hasLoaded ? isParcelaStale(stats ?? null) : false;
          return (
            <Pressable
              onPress={() =>
                navigation.navigate('ParcelaDetail', {
                  parcelaId: item.id,
                  fincaId,
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.cardHeader}>
                <IconCircle
                  name={stale ? 'sprout-outline' : 'map-marker-radius'}
                  tone={stale ? 'danger' : 'primary'}
                  size={44}
                />
                <View style={styles.flex}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View style={styles.metaRow}>
                    <Icon name="identifier" size={14} color={theme.colors.textMuted} />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {formatSigpacRef(item.sigpacRef)}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Icon name="ruler-square" size={14} color={theme.colors.textMuted} />
                    <Text style={styles.metaText}>
                      {item.areaHa !== null ? fmtHa(item.areaHa) : 'Superficie desconocida'}
                    </Text>
                  </View>
                </View>
                <Icon name="chevron-right" size={22} color={theme.colors.textMuted} />
              </View>

              {stale ? (
                <View style={styles.staleBadge}>
                  <Icon name="alert-outline" size={14} color={theme.colors.danger} />
                  <Text style={styles.staleText}>
                    Sin actividad en {PARCELA_STALE_DAYS}+ días
                  </Text>
                </View>
              ) : null}

              <View style={styles.statsRow}>
                <MiniStat
                  icon="sprout"
                  label={`Act. ${PARCELA_STATS_WINDOW_DAYS} días`}
                  value={stats ? String(stats.recentCount) : null}
                  loading={!hasLoaded}
                />
                <MiniStat
                  icon="cash-multiple"
                  label={`Coste ${PARCELA_STATS_WINDOW_DAYS} días`}
                  value={stats ? fmtEur(stats.recentCostEur) : null}
                  loading={!hasLoaded}
                />
                <MiniStat
                  icon="calendar-check-outline"
                  // Stats only cover PARCELA_STATS_WINDOW_DAYS: "none" must say so.
                  label={
                    stats && !stats.lastActividadAt
                      ? `Última (${PARCELA_STATS_WINDOW_DAYS} d)`
                      : 'Última act.'
                  }
                  value={
                    stats
                      ? stats.lastActividadAt
                        ? fmtDate(stats.lastActividadAt)
                        : 'Ninguna'
                      : null
                  }
                  loading={!hasLoaded}
                  compact
                />
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  listContent: { gap: theme.spacing.md, paddingBottom: theme.spacing.xl },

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

  summary: { marginBottom: theme.spacing.xs },
  statsRow: { flexDirection: 'row', gap: theme.spacing.sm },
  note: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: theme.spacing.sm,
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  cardTitle: {
    ...typography.headline,
    fontSize: 17,
    color: theme.colors.text,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  staleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
  },
  staleText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.danger,
  },

  empty: { alignItems: 'center', marginTop: theme.spacing.xl, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
});
