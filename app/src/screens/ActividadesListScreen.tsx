import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ACTIVIDAD_ICONS } from '@/components/actividadIcons';
import { CdeExportModal } from '@/components/CdeExportModal';
import { IconCircle, IconName } from '@/components/IconCircle';
import { OfflineBadge } from '@/components/OfflineBadge';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import {
  ACTIVIDAD_TYPE_LABELS,
  ACTIVIDAD_TYPES,
  Actividad,
  ActividadType,
  actividadesService,
} from '@/services/actividades.service';
import { NetworkError } from '@/services/api';
import type { CdeProblem } from '@/services/cdeExport.service';
import { exportActividadesCsv } from '@/services/cuadernoExport.service';
import { exportCuadernoPdf } from '@/services/cuadernoExportPdf';
import { fincasService } from '@/services/fincas.service';
import { formatCacheAge } from '@/services/offlineCache.service';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'ActividadesList'>;

function fmtEur(n: number | null): string | null {
  if (n === null) return null;
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function fmtEurAbs(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

interface TypeBucket {
  type: ActividadType;
  count: number;
  /** Sum of `costEur` treating null as 0 — see comment in `bucketByType`. */
  totalCost: number;
  /** Number of activities in this bucket that had a recorded cost. */
  costedCount: number;
  /** 0..1, share of `totalCost` over the largest bucket. */
  share: number;
}

/**
 * Group activities by type for the cuaderno breakdown. `costEur` is nullable
 * (some activities — observations, scouting — legitimately have no cost),
 * so we track `costedCount` separately. Buckets where every activity has a
 * null cost still appear with totalCost=0 and a zero-width bar, so the user
 * sees "I did 5 observations" alongside the costed work.
 *
 * Sort by totalCost desc with count as tiebreaker — actionable insight is
 * "where did the money go", and within free activities "what did I do most".
 */
function bucketByType(list: Actividad[]): TypeBucket[] {
  const map = new Map<ActividadType, TypeBucket>();
  for (const a of list) {
    let b = map.get(a.type);
    if (!b) {
      b = {
        type: a.type,
        count: 0,
        totalCost: 0,
        costedCount: 0,
        share: 0,
      };
      map.set(a.type, b);
    }
    b.count += 1;
    if (a.costEur !== null) {
      b.totalCost += a.costEur;
      b.costedCount += 1;
    }
  }
  const buckets = Array.from(map.values());
  let max = 0;
  for (const b of buckets) max = Math.max(max, b.totalCost);
  for (const b of buckets) {
    b.share = max > 0 ? b.totalCost / max : 0;
  }
  buckets.sort((a, b) => {
    if (b.totalCost !== a.totalCost) return b.totalCost - a.totalCost;
    return b.count - a.count;
  });
  return buckets;
}

type PeriodPreset = 'all' | 'year' | 'last12' | 'month';

const PERIOD_LABELS: Record<PeriodPreset, string> = {
  all: 'Todo',
  year: 'Año en curso',
  last12: 'Últimos 12 meses',
  month: 'Mes en curso',
};

const PERIOD_PRESETS: PeriodPreset[] = ['all', 'year', 'last12', 'month'];

function toIso(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Resolve a preset to inclusive ISO `from`/`to` bounds. Computed against the
 * current local date — re-evaluated on every reload (cheap), so a session left
 * open across midnight transparently advances the window.
 */
function resolvePeriod(preset: PeriodPreset): {
  from?: string;
  to?: string;
} {
  if (preset === 'all') return {};
  const now = new Date();
  if (preset === 'year') {
    return {
      from: toIso(new Date(now.getFullYear(), 0, 1)),
      to: toIso(new Date(now.getFullYear(), 11, 31)),
    };
  }
  if (preset === 'last12') {
    const from = new Date(now);
    from.setMonth(from.getMonth() - 12);
    return { from: toIso(from), to: toIso(now) };
  }
  // month
  return {
    from: toIso(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toIso(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

export function ActividadesListScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { fincaId } = route.params;
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [typeFilter, setTypeFilter] = useState<ActividadType | null>(null);
  const [period, setPeriod] = useState<PeriodPreset>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [cdeOpen, setCdeOpen] = useState(false);
  // Set when the user leaves the CDE modal to fix data; reopens it on return.
  const reopenCdeRef = useRef(false);
  const [breakdownExpanded, setBreakdownExpanded] = useState(true);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  const parcelasById = useMemo(() => {
    const map = new Map<string, Parcela>();
    for (const p of parcelas) map.set(p.id, p);
    return map;
  }, [parcelas]);

  const normalisedQuery = useMemo(() => query.trim().toLowerCase(), [query]);

  // Client-side text filter over the period+type-narrowed set the API
  // already returned. Match against description, the translated type label
  // (so "poda" finds prunings even if the user hasn't tapped the chip), and
  // the parcela name (frequent recall pattern: "what did I do in la huerta
  // de arriba?"). Activities whose parcela isn't loaded yet still match on
  // their other fields — never block on a missing lookup.
  const searchedActividades = useMemo(() => {
    if (normalisedQuery.length === 0) return actividades;
    return actividades.filter((a) => {
      if (a.description?.toLowerCase().includes(normalisedQuery)) return true;
      if (
        ACTIVIDAD_TYPE_LABELS[a.type]
          .toLowerCase()
          .includes(normalisedQuery)
      ) {
        return true;
      }
      const parcela = parcelasById.get(a.parcelaId);
      if (parcela?.name.toLowerCase().includes(normalisedQuery)) return true;
      return false;
    });
  }, [actividades, normalisedQuery, parcelasById]);

  const fitoIds = useMemo(
    () =>
      searchedActividades
        .filter((a) => a.type === 'tratamiento_fitosanitario')
        .map((a) => a.id),
    [searchedActividades],
  );

  const buckets = useMemo(
    () => bucketByType(searchedActividades),
    [searchedActividades],
  );

  // Surfaced even when zero so the user sees that the filtered slice has
  // no costed activities (vs simply hiding it would suggest the breakdown
  // wasn't computed).
  const totalCost = useMemo(
    () => buckets.reduce((sum, b) => sum + b.totalCost, 0),
    [buckets],
  );

  const CACHE_KEY = `cache_v1_actividades_${fincaId}`;
  const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const range = resolvePeriod(period);
      const [acts, parcs] = await Promise.all([
        actividadesService.list({
          fincaId,
          ...(typeFilter ? { type: typeFilter } : {}),
          ...range,
        }),
        parcelasService.listByFinca(fincaId),
      ]);
      setActividades(acts);
      setParcelas(parcs);
      setFromCache(false);
      setCachedAt(null);
      try {
        await AsyncStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ actividades: acts, parcelas: parcs, savedAt: new Date().toISOString() }),
        );
      } catch { /* best-effort */ }
    } catch (err) {
      if (err instanceof NetworkError) {
        try {
          const raw = await AsyncStorage.getItem(CACHE_KEY);
          if (raw) {
            const cached = JSON.parse(raw) as {
              actividades: Actividad[];
              parcelas: Parcela[];
              savedAt: string;
            };
            const age = Date.now() - new Date(cached.savedAt).getTime();
            if (age <= CACHE_MAX_AGE_MS) {
              setActividades(cached.actividades);
              setParcelas(cached.parcelas);
              setFromCache(true);
              setCachedAt(cached.savedAt);
              return;
            }
          }
        } catch { /* corrupted cache */ }
      }
      setError(err instanceof Error ? err.message : 'Error cargando actividades');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fincaId, typeFilter, period]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      void load().then(() => {
        if (reopenCdeRef.current) {
          reopenCdeRef.current = false;
          setCdeOpen(true);
        }
      });
    });
    void load().finally(() => setLoading(false));
    return unsub;
  }, [load, navigation]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  async function handleExportPdf(): Promise<void> {
    if (exportingPdf) return;
    setError(null);
    setExportingPdf(true);
    try {
      const finca = await fincasService.getById(fincaId);
      await exportCuadernoPdf(finca, parcelas, null, searchedActividades);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo exportar el PDF');
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleExport(): Promise<void> {
    if (exporting) return;
    setError(null);
    setExporting(true);
    try {
      // Resolve the finca name only at export time — purely cosmetic for the
      // generated filename, no need to block the initial render on it.
      const finca = await fincasService.getById(fincaId);
      // Export reflects the active text search too — if the user filtered
      // to "poda" they want a CSV of prunings, not the whole period.
      await exportActividadesCsv(finca.name, searchedActividades, parcelas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo exportar');
    } finally {
      setExporting(false);
    }
  }

  function handleCdeFix(problem: CdeProblem): void {
    // RN Modal stays above pushed screens, so close it and reopen on return.
    setCdeOpen(false);
    reopenCdeRef.current = true;
    if (problem.fixIn === 'parcela') {
      navigation.navigate('EditParcela', { parcelaId: problem.parcelaId });
    } else {
      navigation.navigate('EditActividad', { actividadId: problem.actividadId, fincaId });
    }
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

  const emptyText =
    parcelas.length === 0
      ? 'Esta finca aún no tiene parcelas. Añade parcelas para registrar actividades.'
      : normalisedQuery.length > 0
        ? `Sin coincidencias para "${query.trim()}".`
        : period !== 'all' || typeFilter !== null
          ? 'Sin actividades para los filtros seleccionados.'
          : 'Sin actividades registradas. Toca «Nueva» para añadir una.';

  // Header scrolls with the list so filters don't eat the screen on phones.
  // Passed as an element (not a component) so the search input keeps focus.
  const listHeader = (
    <View>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Cuaderno</Text>
          <Text style={styles.subtitle}>
            {searchedActividades.length === 1
              ? '1 actividad'
              : `${searchedActividades.length} actividades`}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('CreateActividad', { fincaId })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}
        >
          <Icon name="plus" size={20} color={theme.colors.primaryText} />
          <Text style={styles.newButtonText}>Nueva</Text>
        </Pressable>
      </View>

      <View style={styles.exportRow}>
        <ExportButton
          icon="file-pdf-box"
          label="PDF"
          onPress={handleExportPdf}
          loading={exportingPdf}
          disabled={searchedActividades.length === 0}
        />
        <ExportButton
          icon="file-delimited-outline"
          label="CSV"
          onPress={handleExport}
          loading={exporting}
          disabled={searchedActividades.length === 0}
        />
        <ExportButton
          icon="file-send-outline"
          label="CDE"
          onPress={() => setCdeOpen(true)}
          disabled={fitoIds.length === 0}
        />
      </View>

      <Text style={styles.filterLabel}>Periodo</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {PERIOD_PRESETS.map((p) => (
          <Chip
            key={p}
            label={PERIOD_LABELS[p]}
            selected={period === p}
            onPress={() => setPeriod(p)}
          />
        ))}
      </ScrollView>

      <Text style={styles.filterLabel}>Tipo</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Chip
          icon="view-grid-outline"
          label="Todos"
          selected={typeFilter === null}
          onPress={() => setTypeFilter(null)}
        />
        {ACTIVIDAD_TYPES.map((t) => (
          <Chip
            key={t}
            icon={ACTIVIDAD_ICONS[t]}
            label={ACTIVIDAD_TYPE_LABELS[t]}
            selected={typeFilter === t}
            onPress={() => setTypeFilter(t)}
          />
        ))}
      </ScrollView>

      <View style={styles.search}>
        <Icon name="magnify" size={20} color={theme.colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por descripción, tipo o parcela"
          placeholderTextColor={theme.colors.textMuted}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
          >
            <Icon name="close-circle" size={18} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {buckets.length > 0 ? (
        <View style={styles.breakdown}>
          <Pressable
            onPress={() => setBreakdownExpanded((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: breakdownExpanded }}
            style={styles.breakdownHeader}
          >
            <Icon name="chart-bar" size={18} color={theme.colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.breakdownTitle}>Por tipo de labor</Text>
              <Text style={styles.breakdownMeta}>
                {searchedActividades.length} act. · {fmtEurAbs(totalCost)}
              </Text>
            </View>
            <Icon
              name={breakdownExpanded ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={theme.colors.textMuted}
            />
          </Pressable>
          {breakdownExpanded
            ? buckets.map((b) => (
                <View key={b.type} style={styles.bucketRow}>
                  <Icon name={ACTIVIDAD_ICONS[b.type]} size={18} color={theme.colors.primary} />
                  <View style={styles.flex}>
                    <View style={styles.bucketHeader}>
                      <Text style={styles.bucketCategory} numberOfLines={1}>
                        {ACTIVIDAD_TYPE_LABELS[b.type]}
                      </Text>
                      {/* "0 €" is meaningless when no activity in the bucket had a cost. */}
                      <Text style={styles.bucketAmount}>
                        {b.costedCount === 0 ? 'sin coste' : fmtEurAbs(b.totalCost)}
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[styles.barFill, { width: `${Math.max(2, b.share * 100)}%` }]}
                      />
                    </View>
                    <Text style={styles.bucketMeta}>
                      {b.count} act.
                      {b.costedCount > 0 && b.costedCount < b.count
                        ? ` · ${b.costedCount} con coste`
                        : ''}
                    </Text>
                  </View>
                </View>
              ))
            : null}
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );

  return (
    <Screen>
      {fromCache && cachedAt ? (
        <View style={styles.cacheBanner}>
          <Icon name="wifi-off" size={16} color="#7A5000" />
          <Text style={styles.cacheBannerText}>
            Sin conexión · Datos guardados {formatCacheAge(cachedAt)}
          </Text>
        </View>
      ) : null}
      <OfflineBadge compact />

      <FlatList
        data={searchedActividades}
        keyExtractor={(a) => a.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.empty}>
            <IconCircle name="notebook-outline" size={64} />
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const parcela = parcelasById.get(item.parcelaId);
          const cost = fmtEur(item.costEur);
          return (
            <Pressable
              onPress={() =>
                navigation.navigate('ActividadDetail', {
                  actividadId: item.id,
                  fincaId,
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <IconCircle name={ACTIVIDAD_ICONS[item.type]} />
              <View style={styles.flex}>
                <View style={styles.itemHeader}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {ACTIVIDAD_TYPE_LABELS[item.type]}
                  </Text>
                  <Text style={styles.itemDate}>{fmtDate(item.performedAt)}</Text>
                </View>
                <Text style={styles.itemMeta} numberOfLines={1}>
                  {parcela?.name ?? 'Parcela desconocida'}
                  {cost ? ` · ${cost}` : ''}
                </Text>
                {item.description ? (
                  <Text style={styles.itemDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        }}
      />
      <CdeExportModal
        visible={cdeOpen}
        fincaId={fincaId}
        actividadIds={fitoIds}
        onClose={() => setCdeOpen(false)}
        onFix={handleCdeFix}
      />
    </Screen>
  );
}

// ---------- Sub-components ----------

function Chip({
  icon,
  label,
  selected,
  onPress,
}: {
  icon?: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  const fg = selected ? theme.colors.primaryText : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? fg : theme.colors.primary} /> : null}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

function ExportButton({
  icon,
  label,
  onPress,
  loading,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}): JSX.Element {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.exportButton,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <Icon name={icon} size={18} color={theme.colors.primary} />
      )}
      <Text style={styles.exportText}>{label}</Text>
    </Pressable>
  );
}

// ---------- Styles ----------

const PRIMARY_SOFT = 'rgba(62, 82, 25, 0.10)';

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  listContent: { gap: theme.spacing.sm, paddingBottom: theme.spacing.xl },

  cacheBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFF3CD',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    marginBottom: theme.spacing.sm,
  },
  cacheBannerText: {
    ...typography.bodyMedium,
    color: '#7A5000',
    fontSize: 12,
  },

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
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.pill,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 16,
  },
  newButtonText: {
    ...typography.headline,
    fontSize: 15,
    color: theme.colors.primaryText,
  },

  exportRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: theme.radius.pill,
    backgroundColor: PRIMARY_SOFT,
  },
  exportText: {
    ...typography.headline,
    fontSize: 14,
    color: theme.colors.primary,
  },

  filterLabel: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginBottom: theme.spacing.xs,
  },
  filterRow: {
    gap: theme.spacing.xs,
    alignItems: 'center',
    paddingBottom: theme.spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
  },
  chipSelected: { backgroundColor: theme.colors.primary },
  chipText: {
    ...typography.label,
    fontSize: 13,
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: 44,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    // DESIGN.md "ghost border" for inputs: outline_variant at 20% opacity.
    borderWidth: 1,
    borderColor: 'rgba(197, 200, 184, 0.2)',
    marginBottom: theme.spacing.md,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    height: '100%',
    color: theme.colors.text,
    fontSize: 14,
  },

  breakdown: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  breakdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  breakdownTitle: {
    ...typography.headline,
    fontSize: 15,
    color: theme.colors.text,
  },
  breakdownMeta: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  bucketRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  bucketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bucketCategory: {
    ...typography.bodyMedium,
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
    marginRight: theme.spacing.sm,
  },
  bucketAmount: {
    ...typography.headline,
    fontSize: 14,
    color: theme.colors.text,
  },
  barTrack: {
    height: 6,
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.pill,
    marginTop: 6,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  bucketMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  itemTitle: {
    ...typography.headline,
    flex: 1,
    fontSize: 15,
    color: theme.colors.text,
  },
  itemDate: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  itemMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    marginTop: 2,
    fontSize: 13,
  },
  itemDesc: {
    ...typography.body,
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    fontSize: 13,
  },

  empty: { alignItems: 'center', marginTop: theme.spacing.lg, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
  error: {
    color: theme.colors.danger,
    marginBottom: theme.spacing.md,
  },
});
