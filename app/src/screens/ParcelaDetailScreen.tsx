import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ACTIVIDAD_ICONS } from '@/components/actividadIcons';
import { IconCircle, IconName } from '@/components/IconCircle';
import { MiniStat } from '@/components/MiniStat';
import { ParcelaMap } from '@/components/ParcelaMap';
import { PillButton } from '@/components/PillButton';
import { PlazoSeguridadBanner } from '@/components/PlazoSeguridadBanner';
import { PantallaCargando } from '@/components/Esqueleto';
import { Screen } from '@/components/Screen';
import { DgcList } from '@/components/DgcList';
import { SectionTitle } from '@/components/SectionTitle';
import type { MainStackParamList } from '@/navigation/types';
import {
  ACTIVIDAD_TYPE_LABELS,
  Actividad,
  ActividadType,
  actividadesService,
} from '@/services/actividades.service';
import {
  GeoJsonPolygon,
  Parcela,
  parcelasService,
} from '@/services/parcelas.service';
import { computeParcelaMetrics } from '@/services/parcelaMetrics.service';
import { strictestActivePlazo } from '@/services/plazoSeguridad.service';
import type { SigpacReference } from '@/services/sigpac.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { confirmDestructive } from '@/utils/confirm';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'ParcelaDetail'>;

/** How many recent activities to show inline. Past this we show a counter
 * hint instead of an unbounded list — when a grower opens a parcela the
 * value is "what happened recently here", not "everything ever". For deep
 * historical browsing the cuaderno screen is the right surface. */
const RECENT_LIMIT = 8;

/** Year window for the activity-type breakdown. 12 months covers a full
 * agricultural cycle (poda, abonado, tratamientos primavera/verano, cosecha
 * en otoño/invierno) regardless of when the user opens the screen. */
const TYPE_BREAKDOWN_DAYS = 365;

function formatSigpacRef(ref: SigpacReference | null): string {
  if (!ref) return 'Sin referencia SIGPAC';
  const tail = ref.recinto ? `:${ref.recinto}` : '';
  return `${ref.provincia}:${ref.municipio}:${ref.poligono}:${ref.parcela}${tail}`;
}

function fmtEur(n: number | null): string | null {
  if (n === null) return null;
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function formatRelativeDate(iso: string): string {
  // Manual diff in days against today; avoids dragging in date-fns just to
  // render "hoy / hace N días" for a single label.
  const today = new Date();
  const target = new Date(iso);
  const oneDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.round(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(target.getFullYear(), target.getMonth(), target.getDate())) /
      oneDay,
  );
  if (diffDays === 0) return 'hoy';
  if (diffDays === 1) return 'ayer';
  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return days === 1 ? 'mañana' : `en ${days} días`;
  }
  if (diffDays < 30) return `hace ${diffDays} días`;
  const months = Math.round(diffDays / 30);
  if (months < 12) return `hace ${months} mes${months === 1 ? '' : 'es'}`;
  const years = Math.round(diffDays / 365);
  return `hace ${years} año${years === 1 ? '' : 's'}`;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Cheap centroid: arithmetic mean of every vertex. Not the geometric
 * centroid (Shoelace), but for our convex-ish parcelas it's close enough
 * to drop a "Cómo llegar" pin in the right field. */
function geometryCentroid(g: GeoJsonPolygon): { lat: number; lng: number } | null {
  let sumLng = 0;
  let sumLat = 0;
  let n = 0;
  const visit = (pts: number[][]): void => {
    for (const pt of pts) {
      if (pt.length >= 2) {
        sumLng += pt[0]!;
        sumLat += pt[1]!;
        n++;
      }
    }
  };
  if (g.type === 'Polygon') {
    for (const ring of g.coordinates as number[][][]) visit(ring);
  } else {
    for (const poly of g.coordinates as number[][][][]) {
      for (const ring of poly) visit(ring);
    }
  }
  if (n === 0) return null;
  return { lat: sumLat / n, lng: sumLng / n };
}

/** Open the device's preferred maps app at the given coordinates with a
 * dropped pin. Uses the Google Maps universal URL because it resolves
 * cleanly on both iOS (opens Apple Maps or Google Maps depending on
 * what's installed) and Android (Maps Intent). */
async function openInMaps(lat: number, lng: number, label: string): Promise<void> {
  const q = encodeURIComponent(label);
  const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${q}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      'No se pudo abrir Maps',
      'No hay ninguna aplicación de mapas registrada en este dispositivo.',
    );
  }
}

interface TypeBucket {
  type: ActividadType;
  count: number;
}

function bucketByType(list: Actividad[]): TypeBucket[] {
  const map = new Map<ActividadType, number>();
  for (const a of list) {
    map.set(a.type, (map.get(a.type) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

export function ParcelaDetailScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { parcelaId, fincaId } = route.params;

  const [parcela, setParcela] = useState<Parcela | null>(null);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [loading, setLoading] = useState(true);
  const [actividadesLoading, setActividadesLoading] = useState(true);
  const [actividadesError, setActividadesError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const p = await parcelasService.getById(parcelaId);
      setParcela(p);
      navigation.setOptions({ title: p.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando parcela');
    }
  }, [parcelaId, navigation]);

  // Activities fetch is independent from the parcela metadata fetch — they
  // can race and render as data arrives. A failure to load activities does
  // NOT block showing the parcela info (a grower might still want to edit
  // the parcela even if activity history is temporarily unreachable).
  const loadActividades = useCallback(async (): Promise<void> => {
    setActividadesError(null);
    try {
      const list = await actividadesService.list({ parcelaId });
      // Backend ordering isn't guaranteed; sort by performedAt desc with id
      // as stable tiebreaker so re-renders don't shuffle the list.
      const sorted = [...list].sort((a, b) => {
        if (a.performedAt !== b.performedAt)
          return a.performedAt > b.performedAt ? -1 : 1;
        return a.id < b.id ? 1 : -1;
      });
      setActividades(sorted);
    } catch (err) {
      setActividadesError(
        err instanceof Error ? err.message : 'Error cargando actividades',
      );
    }
  }, [parcelaId]);

  useEffect(() => {
    void Promise.all([
      load().finally(() => setLoading(false)),
      loadActividades().finally(() => setActividadesLoading(false)),
    ]);
    // Reload both on focus so returning from edits / new activity refreshes
    // the screen without a manual pull.
    const unsub = navigation.addListener('focus', () => {
      void load();
      void loadActividades();
    });
    return unsub;
  }, [load, loadActividades, navigation]);

  const recentActividades = useMemo(
    () => actividades.slice(0, RECENT_LIMIT),
    [actividades],
  );

  const lastActividad = actividades[0] ?? null;

  // Plazo de seguridad activo (RD 1311/2012). Computed from the activities
  // we already loaded — no extra round-trip. The "strictest" choice handles
  // the case where two recent tratamientos overlap with different PHIs:
  // the longer expiry wins.
  const activePlazo = useMemo(
    () => strictestActivePlazo(actividades),
    [actividades],
  );

  // Per-type counts over the last year. We compute over the full list and
  // filter by date here rather than refetching with `from=` because we
  // already have everything in memory; one round-trip is cheaper than two.
  const typeBuckets = useMemo(() => {
    const cutoff = isoDaysAgo(TYPE_BREAKDOWN_DAYS);
    return bucketByType(actividades.filter((a) => a.performedAt >= cutoff));
  }, [actividades]);

  // Cost-per-hectare metrics, same 12-month window as the type breakdown
  // above so the two cards line up. Pure derivation — no fetch.
  const metrics12m = useMemo(
    () =>
      computeParcelaMetrics(parcela?.areaHa ?? null, actividades, {
        fromIso: isoDaysAgo(TYPE_BREAKDOWN_DAYS),
      }),
    [parcela?.areaHa, actividades],
  );

  // Centroid is reused twice: once for the map's implicit centring (the
  // map's own fitBounds drives the view) and once for the deep-link to
  // open the device's maps app. Memoised so toggling unrelated state
  // doesn't recompute on every render. MUST live above the early-return
  // below so the hook order stays stable across renders (Rules of Hooks).
  const centroid = useMemo(
    () => (parcela?.geometry ? geometryCentroid(parcela.geometry) : null),
    [parcela?.geometry],
  );

  async function confirmDelete(): Promise<void> {
    if (!parcela || deleting) return;
    const ok = await confirmDestructive({
      title: 'Eliminar parcela',
      message:
        'Si hay actividades asociadas, el backend impedirá el borrado. ¿Continuar?',
      confirmLabel: 'Eliminar',
    });
    if (ok) void doDelete();
  }

  async function doDelete(): Promise<void> {
    if (!parcela) return;
    setDeleting(true);
    setError(null);
    try {
      await parcelasService.remove(parcela.id);
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar');
      setDeleting(false);
    }
  }

  if (loading || !parcela) {
    if (!error) return <PantallaCargando forma="ficha" />;
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{parcela.name}</Text>
        <View style={styles.tagsRow}>
          <Tag icon="identifier" text={formatSigpacRef(parcela.sigpacRef)} />
          <Tag
            icon="ruler-square"
            text={parcela.areaHa !== null ? fmtHa(parcela.areaHa) : 'Superficie desconocida'}
          />
        </View>

        {/* Map first: for a grower the visual answer to "which plot is
            this?" beats every label. ParcelaMap renders its own empty state. */}
        <View style={styles.map}>
          <ParcelaMap
            shapes={
              parcela.geometry
                ? [{ geometry: parcela.geometry, label: parcela.name }]
                : null
            }
          />
        </View>

        {centroid ? (
          <View style={styles.mapActions}>
            <PillButton
              icon="directions"
              label="Cómo llegar"
              onPress={() => void openInMaps(centroid.lat, centroid.lng, parcela.name)}
            />
            <View style={styles.coords}>
              <Icon name="crosshairs-gps" size={14} color={theme.colors.textMuted} />
              <Text style={styles.coordsText}>
                {centroid.lat.toFixed(5)}, {centroid.lng.toFixed(5)}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Plazo de seguridad above everything else so a grower opening the
            parcela mid-PHI sees the warning first. Tap opens the tratamiento. */}
        <PlazoSeguridadBanner
          status={activePlazo}
          onPress={(s) =>
            navigation.navigate('ActividadDetail', {
              actividadId: s.actividadId,
              fincaId,
            })
          }
        />

        <SectionTitle icon="bank-outline" title="Recintos de la Junta" />
        <View style={styles.dgcs}>
          <DgcList parcelaId={parcelaId} />
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.flex}>
            <SectionTitle icon="notebook-outline" title="Actividades" />
          </View>
          <PillButton
            icon="plus"
            label="Nueva"
            onPress={() =>
              navigation.navigate('CreateActividad', {
                fincaId,
                parcelaId: parcela.id,
              })
            }
            disabled={deleting}
          />
        </View>

        {actividadesLoading ? (
          <View style={styles.panel}>
            <ActivityIndicator color={theme.colors.primary} />
          </View>
        ) : actividadesError ? (
          <View style={styles.panel}>
            <Text style={styles.error}>{actividadesError}</Text>
          </View>
        ) : actividades.length === 0 ? (
          <View style={[styles.panel, styles.emptyPanel]}>
            <IconCircle name="notebook-outline" />
            <Text style={[styles.muted, styles.flex]}>
              Sin actividades registradas en esta parcela. Pulsa «Nueva» para
              registrar la primera (poda, tratamiento, abonado…).
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.statsRow}>
              <MiniStat icon="counter" label="Total" value={String(actividades.length)} />
              <MiniStat
                icon="calendar-check-outline"
                label={lastActividad ? ACTIVIDAD_TYPE_LABELS[lastActividad.type] : 'Última'}
                value={lastActividad ? formatRelativeDate(lastActividad.performedAt) : null}
                compact
              />
            </View>

            {/* Costes por hectárea — only when at least one row in the 12m
                window has a cost; otherwise "0 €/ha" would read as a
                misleading insight rather than missing data. */}
            {metrics12m.activityCountWithCost > 0 ? (
              <View style={styles.panel}>
                <View style={styles.panelHeader}>
                  <IconCircle name="cash-multiple" />
                  <View style={styles.flex}>
                    <Text style={styles.panelLabel}>Costes · últimos 12 meses</Text>
                    <Text style={styles.metricsHeadline}>
                      {metrics12m.costEurPerHa !== null
                        ? `${fmtInt(metrics12m.costEurPerHa)} €/ha`
                        : `${fmtInt(metrics12m.totalCostEur)} €`}
                    </Text>
                    <Text style={styles.muted}>
                      {metrics12m.costEurPerHa !== null
                        ? `${fmtInt(metrics12m.totalCostEur)} € totales`
                        : 'Sin superficie definida'}
                    </Text>
                  </View>
                </View>

                {metrics12m.byType.slice(0, 3).map((b) => {
                  const eurPerHaByType =
                    parcela.areaHa && parcela.areaHa > 0
                      ? b.totalCostEur / parcela.areaHa
                      : null;
                  return (
                    <View key={b.type} style={styles.metricsRow}>
                      <Icon name={ACTIVIDAD_ICONS[b.type]} size={18} color={theme.colors.primary} />
                      <View style={styles.flex}>
                        <View style={styles.metricsRowHeader}>
                          <Text style={styles.metricsRowLabel} numberOfLines={1}>
                            {b.label}
                          </Text>
                          <Text style={styles.metricsRowValue}>
                            {fmtInt(b.totalCostEur)} €
                            {eurPerHaByType !== null ? ` · ${fmtInt(eurPerHaByType)} €/ha` : ''}
                          </Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[styles.barFill, { width: `${Math.max(2, b.share * 100)}%` }]}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}

                <Text style={styles.note}>
                  {metrics12m.activityCountWithCost} de {metrics12m.activityCount} actividades
                  con coste registrado
                  {metrics12m.fitosanitarioCostEur > 0
                    ? ` · tratamientos: ${fmtInt(metrics12m.fitosanitarioCostEur)} €`
                    : ''}
                </Text>
                {parcela.areaHa === null ? (
                  <Text style={styles.note}>
                    Define la superficie de la parcela para ver el coste por hectárea.
                  </Text>
                ) : null}
              </View>
            ) : null}

            {typeBuckets.length > 0 ? (
              <View style={styles.panel}>
                <Text style={styles.panelLabel}>Últimos 12 meses · por tipo</Text>
                <View style={styles.typeChipsRow}>
                  {typeBuckets.map((b) => (
                    <View key={b.type} style={styles.typeChip}>
                      <Icon name={ACTIVIDAD_ICONS[b.type]} size={14} color={theme.colors.primary} />
                      <Text style={styles.typeChipText}>
                        {ACTIVIDAD_TYPE_LABELS[b.type]} · {b.count}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {recentActividades.map((a) => {
              const cost = fmtEur(a.costEur);
              return (
                <Pressable
                  key={a.id}
                  onPress={() =>
                    navigation.navigate('ActividadDetail', {
                      actividadId: a.id,
                      fincaId,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Ver actividad ${ACTIVIDAD_TYPE_LABELS[a.type]} del ${fmtDate(a.performedAt)}`}
                  style={({ pressed }) => [styles.actCard, pressed && styles.pressed]}
                >
                  <IconCircle name={ACTIVIDAD_ICONS[a.type]} />
                  <View style={styles.flex}>
                    <View style={styles.actHeader}>
                      <Text style={styles.actType} numberOfLines={1}>
                        {ACTIVIDAD_TYPE_LABELS[a.type]}
                      </Text>
                      {cost ? <Text style={styles.actCost}>{cost}</Text> : null}
                    </View>
                    <View style={styles.actMetaRow}>
                      <Text style={styles.actMeta}>
                        {fmtDate(a.performedAt)} · {formatRelativeDate(a.performedAt)}
                      </Text>
                      {a.photos.length > 0 ? (
                        <View style={styles.photos}>
                          <Icon name="image-outline" size={13} color={theme.colors.textMuted} />
                          <Text style={styles.actMeta}>{a.photos.length}</Text>
                        </View>
                      ) : null}
                    </View>
                    {a.description ? (
                      <Text style={styles.actDesc} numberOfLines={2}>
                        {a.description}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}

            {actividades.length > RECENT_LIMIT ? (
              <Text style={styles.moreHint}>
                Mostrando las {RECENT_LIMIT} más recientes de {actividades.length}. Abre el
                cuaderno de campo para ver el histórico completo.
              </Text>
            ) : null}
          </>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.ownerActions}>
          <PillButton
            icon="pencil-outline"
            label="Editar parcela"
            onPress={() => navigation.navigate('EditParcela', { parcelaId: parcela.id })}
            disabled={deleting}
            style={styles.flex}
          />
          <PillButton
            icon="trash-can-outline"
            label="Eliminar"
            variant="danger"
            onPress={confirmDelete}
            loading={deleting}
            style={styles.flex}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

// ---------- Sub-components ----------

function Tag({ icon, text }: { icon: IconName; text: string }): JSX.Element {
  return (
    <View style={styles.tag}>
      <Icon name={icon} size={14} color={theme.colors.primary} />
      <Text style={styles.tagText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function fmtInt(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function fmtHa(n: number): string {
  return `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
}

// ---------- Styles ----------

const PRIMARY_SOFT = 'rgba(62, 82, 25, 0.10)';

const styles = StyleSheet.create({
  dgcs: { marginBottom: theme.spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  scroll: { paddingBottom: theme.spacing.xl },

  title: {
    ...typography.display,
    fontSize: 28,
    color: theme.colors.text,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: PRIMARY_SOFT,
  },
  tagText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.primary,
  },

  map: {
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
  },
  mapActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  coords: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  coordsText: {
    ...typography.body,
    flexShrink: 1,
    fontSize: 12,
    color: theme.colors.textMuted,
    textAlign: 'right',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },

  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  emptyPanel: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  panelLabel: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  metricsHeadline: {
    ...typography.display,
    fontSize: 24,
    color: theme.colors.text,
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  metricsRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  metricsRowLabel: {
    ...typography.bodyMedium,
    flex: 1,
    fontSize: 13,
    color: theme.colors.text,
  },
  metricsRowValue: {
    ...typography.headline,
    fontSize: 13,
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
  note: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: theme.spacing.sm,
  },
  typeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceLow,
  },
  typeChipText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.text,
  },

  actCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  actHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  actType: {
    ...typography.headline,
    flex: 1,
    fontSize: 15,
    color: theme.colors.text,
  },
  actCost: {
    ...typography.headline,
    fontSize: 14,
    color: theme.colors.text,
  },
  actMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: 2,
  },
  actMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  photos: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actDesc: {
    ...typography.body,
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
    fontSize: 13,
  },
  moreHint: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginVertical: theme.spacing.sm,
    textAlign: 'center',
  },
  muted: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
  },

  ownerActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  error: {
    color: theme.colors.danger,
    marginTop: theme.spacing.sm,
  },
});
