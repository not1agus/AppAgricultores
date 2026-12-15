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

import { Chip } from '@/components/Chip';
import { IconCircle, IconName } from '@/components/IconCircle';
import { MiniStat } from '@/components/MiniStat';
import { PillButton } from '@/components/PillButton';
import { PantallaCargando } from '@/components/Esqueleto';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { StatusPill } from '@/components/StatusPill';
import type { MainStackParamList } from '@/navigation/types';
import { Ticket, ticketsService } from '@/services/tickets.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'TicketsList'>;

/**
 * The user's mental model for tickets is action-oriented, not status-oriented:
 * "what needs my attention" vs "what's done". The four raw status values
 * (pending/processing/done/failed/manual) collapse into two buckets for the
 * user — anything that's not yet a confirmed transaction is "to-do".
 *
 * `review` = status !== 'done' OR transaccionId === null
 *   captures both pre-OCR / failed-OCR rows AND the gap between OCR finishing
 *   and the user pressing "Confirmar".
 * `confirmed` = transaccionId !== null
 *   the ticket has been promoted to a movement on the campaign ledger.
 *
 * Mutually exclusive: a ticket is in exactly one of these (plus `all`).
 */
type StatusBucket = 'all' | 'review' | 'confirmed';

const BUCKET_LABELS: Record<StatusBucket, string> = {
  all: 'Todos',
  review: 'Por revisar',
  confirmed: 'Confirmados',
};

const BUCKET_PRESETS: StatusBucket[] = ['all', 'review', 'confirmed'];

function ticketBucket(t: Ticket): Exclude<StatusBucket, 'all'> {
  return t.transaccionId !== null ? 'confirmed' : 'review';
}

function fmtEur(n: number): string {
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function ticketTotal(t: Ticket): number | null {
  const fields = t.corrected ?? t.parsed;
  return fields?.totalEur ?? null;
}

interface TicketsStats {
  total: number;
  reviewCount: number;
  confirmedCount: number;
  /** Sum of `totalEur` over confirmed tickets only — that's the figure that
   * matches what hit the campaign ledger. Pending tickets may have OCR'd
   * totals but until confirmed they're not committed numbers. */
  confirmedTotalEur: number;
  /** Subset of confirmedTotalEur where we actually had a totalEur to add.
   * If a confirmed ticket has no OCR'd total (rare but possible — manual
   * confirm with amount captured elsewhere), it's counted as 1 confirmed
   * but contributes 0 to the sum, which would lie about the total. We track
   * the count separately so the UI can hint when the sum is incomplete. */
  confirmedWithTotalCount: number;
}

function computeStats(list: Ticket[]): TicketsStats {
  let reviewCount = 0;
  let confirmedCount = 0;
  let confirmedTotalEur = 0;
  let confirmedWithTotalCount = 0;
  for (const t of list) {
    const bucket = ticketBucket(t);
    if (bucket === 'review') reviewCount += 1;
    else {
      confirmedCount += 1;
      const total = ticketTotal(t);
      if (total !== null) {
        confirmedTotalEur += total;
        confirmedWithTotalCount += 1;
      }
    }
  }
  return {
    total: list.length,
    reviewCount,
    confirmedCount,
    confirmedTotalEur,
    confirmedWithTotalCount,
  };
}

export function TicketsListScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [bucket, setBucket] = useState<StatusBucket>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      setTickets(await ticketsService.listByFinca(fincaId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando tickets');
    }
  }, [fincaId]);

  // Reload every time the screen regains focus so new scans show up.
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      void load();
    });
    void load().finally(() => setLoading(false));
    return unsub;
  }, [load, navigation]);

  // Stats are computed over the full unfiltered list — they're a global
  // health view of the finca's ticket pile, not of the current narrowing.
  // A "confirmed: 5" cell is only meaningful as an absolute, not relative
  // to whatever filter is on.
  const stats = useMemo(() => computeStats(tickets), [tickets]);

  const filteredByBucket = useMemo(() => {
    if (bucket === 'all') return tickets;
    return tickets.filter((t) => ticketBucket(t) === bucket);
  }, [tickets, bucket]);

  // Trim once per query change so a stray space doesn't filter to empty.
  const normalisedQuery = useMemo(() => query.trim().toLowerCase(), [query]);

  const visibleTickets = useMemo(() => {
    if (normalisedQuery.length === 0) return filteredByBucket;
    return filteredByBucket.filter((t) => {
      const fields = t.corrected ?? t.parsed;
      if (fields?.almazara?.toLowerCase().includes(normalisedQuery))
        return true;
      if (fields?.fecha?.toLowerCase().includes(normalisedQuery)) return true;
      if (t.notes?.toLowerCase().includes(normalisedQuery)) return true;
      return false;
    });
  }, [filteredByBucket, normalisedQuery]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (loading) return <PantallaCargando forma="lista" />;

  const isFiltered = bucket !== 'all' || normalisedQuery.length > 0;
  // Only flag "incomplete sum" when there's at least one confirmed ticket
  // missing a total — otherwise the note is noise.
  const sumIsPartial =
    stats.confirmedCount > 0 &&
    stats.confirmedWithTotalCount < stats.confirmedCount;

  return (
    <Screen>
      <FlatList
        data={visibleTickets}
        keyExtractor={(t) => t.id}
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
                <Text style={styles.title}>Tickets</Text>
                <Text style={styles.subtitle}>De almazara, leídos con OCR</Text>
              </View>
              <PuntoGuia id="escanear-ticket">
                <PillButton
                  icon="camera-outline"
                  label="Escanear"
                  variant="primary"
                  onPress={() => navigation.navigate('TicketScan', { fincaId })}
                />
              </PuntoGuia>
            </View>

            {tickets.length > 0 ? (
              <>
                <View style={styles.statsRow}>
                  <MiniStat icon="receipt-text-outline" label="Total" value={String(stats.total)} />
                  <MiniStat
                    icon="clipboard-alert-outline"
                    label="Por revisar"
                    value={String(stats.reviewCount)}
                    alert={stats.reviewCount > 0}
                  />
                  <MiniStat
                    icon="check-decagram-outline"
                    label="Confirmados"
                    value={String(stats.confirmedCount)}
                  />
                </View>

                <View style={styles.totalCard}>
                  <IconCircle name="cash-check" />
                  <View style={styles.flex}>
                    <Text style={styles.totalLabel}>Total facturado (confirmados)</Text>
                    <Text style={styles.totalValue}>{fmtEur(stats.confirmedTotalEur)}</Text>
                    {sumIsPartial ? (
                      <Text style={styles.note}>
                        {stats.confirmedCount - stats.confirmedWithTotalCount} sin importe
                        registrado: total parcial
                      </Text>
                    ) : null}
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {BUCKET_PRESETS.map((b) => {
                    // Count next to each chip so the user picks knowingly.
                    const count =
                      b === 'all'
                        ? stats.total
                        : b === 'review'
                          ? stats.reviewCount
                          : stats.confirmedCount;
                    return (
                      <Chip
                        key={b}
                        icon={BUCKET_ICON[b]}
                        label={`${BUCKET_LABELS[b]} · ${count}`}
                        selected={bucket === b}
                        onPress={() => setBucket(b)}
                      />
                    );
                  })}
                </ScrollView>

                <SearchField
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Buscar por almazara, fecha o notas"
                />
              </>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <IconCircle name="receipt-text-outline" size={64} />
            <Text style={styles.emptyText}>
              {tickets.length === 0
                ? 'Aún no hay tickets. Pulsa «Escanear» para capturar el primero.'
                : normalisedQuery.length > 0
                  ? `Sin coincidencias para "${query.trim()}".`
                  : isFiltered
                    ? 'Sin tickets en este filtro.'
                    : 'Sin tickets.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const fields = item.corrected ?? item.parsed;
          const confirmed = item.transaccionId !== null;
          const total = ticketTotal(item);
          return (
            <Pressable
              onPress={() =>
                navigation.navigate('TicketDetail', {
                  ticketId: item.id,
                  fincaId,
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <IconCircle
                name={confirmed ? 'check-decagram-outline' : 'receipt-text-clock-outline'}
                tone={confirmed ? 'primary' : 'warning'}
                size={44}
              />
              <View style={styles.flex}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {fields?.almazara?.trim() || 'Almazara sin leer'}
                  </Text>
                  <StatusPill status={item.status} />
                </View>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {fields?.fecha ? fmtDate(fields.fecha) : 'Fecha sin leer'}
                </Text>
                <View style={styles.amountRow}>
                  {total !== null ? (
                    <Text style={styles.amount}>{fmtEur(total)}</Text>
                  ) : (
                    <Text style={styles.cardMeta}>Importe sin leer</Text>
                  )}
                  {confirmed ? (
                    <View style={styles.confirmedRow}>
                      <Icon name="check-circle" size={14} color={theme.colors.primary} />
                      <Text style={styles.confirmedText}>Transacción creada</Text>
                    </View>
                  ) : null}
                </View>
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

const BUCKET_ICON: Record<StatusBucket, IconName> = {
  all: 'receipt-text-outline',
  review: 'clipboard-alert-outline',
  confirmed: 'check-decagram-outline',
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

  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  totalLabel: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  totalValue: {
    ...typography.display,
    color: theme.colors.text,
    fontSize: 24,
    marginTop: 2,
  },
  note: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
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
  cardMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: 4,
  },
  amount: {
    ...typography.headline,
    fontSize: 16,
    color: theme.colors.text,
  },
  confirmedRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  confirmedText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.primary,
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
