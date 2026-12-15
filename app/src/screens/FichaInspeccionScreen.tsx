import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconCircle } from '@/components/IconCircle';
import { InfoRow } from '@/components/InfoRow';
import { PillButton } from '@/components/PillButton';
import { PantallaCargando } from '@/components/Esqueleto';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import type { MainStackParamList } from '@/navigation/types';
import {
  Actividad,
  actividadesService,
} from '@/services/actividades.service';
import { Campana, campanasService } from '@/services/campanas.service';
import { exportCuadernoPdf } from '@/services/cuadernoExportPdf';
import { EstadoCuePill } from '@/components/cue/EstadoCuePill';
import { TratamFitoResumen } from '@/components/cue/TratamFitoResumen';
import { type EstadoCue, type TratamFitoDatos, cueService } from '@/services/cue.service';
import { Finca, fincasService } from '@/services/fincas.service';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

type Props = NativeStackScreenProps<MainStackParamList, 'FichaInspeccion'>;

// ─── Types ───────────────────────────────────────────────────────────────────

interface FichaData {
  finca: Finca;
  parcelas: Parcela[];
  campanas: Campana[];
  actividades: Actividad[];
  cachedAt: string;
}

const CACHE_PREFIX = 'fichaInspeccion_v1_';
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ─── Helpers ─────────────────────────────────────────────────────────────────

function cacheKey(fincaId: string): string {
  return `${CACHE_PREFIX}${fincaId}`;
}

async function loadFromCache(fincaId: string): Promise<FichaData | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(fincaId));
    if (!raw) return null;
    const data = JSON.parse(raw) as FichaData;
    const age = Date.now() - new Date(data.cachedAt).getTime();
    if (age > CACHE_MAX_AGE_MS) return null;
    return data;
  } catch {
    return null;
  }
}

async function saveToCache(fincaId: string, data: Omit<FichaData, 'cachedAt'>): Promise<void> {
  try {
    const payload: FichaData = { ...data, cachedAt: new Date().toISOString() };
    await AsyncStorage.setItem(cacheKey(fincaId), JSON.stringify(payload));
  } catch {
    // best-effort cache write
  }
}

function fmtCacheAge(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `hace ${days} día${days !== 1 ? 's' : ''}`;
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function FichaInspeccionScreen({ route }: Props): JSX.Element {
  const { fincaId, fincaName } = route.params;

  const [data, setData] = useState<FichaData | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  // Si cada tratamiento está enviado a la Junta (llega después, sin frenar la ficha).
  const [estados, setEstados] = useState<Record<string, EstadoCue>>({});

  useEffect(() => {
    if (!data || data.actividades.length === 0) return;
    let cancelado = false;
    void Promise.all(
      data.actividades.map((a) =>
        cueService
          .estadoActividad(a.id)
          .then((r) => [a.id, r.estado] as const)
          .catch(() => null),
      ),
    ).then((lista) => {
      if (cancelado) return;
      setEstados(Object.fromEntries(lista.filter((x): x is readonly [string, EstadoCue] => x !== null)));
    });
    return () => {
      cancelado = true;
    };
  }, [data]);

  const load = useCallback(async (silent = false): Promise<void> => {
    if (!silent) setError(null);
    try {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 90);
      const fromDate = cutoff.toISOString().slice(0, 10);

      const [finca, parcelas, campanas, actividades] = await Promise.all([
        fincasService.getById(fincaId),
        parcelasService.listByFinca(fincaId),
        campanasService.listByFinca(fincaId),
        actividadesService.list({
          fincaId,
          type: 'tratamiento_fitosanitario',
          from: fromDate,
        }),
      ]);
      const fetched = { finca, parcelas, campanas, actividades };
      await saveToCache(fincaId, fetched);
      setData({ ...fetched, cachedAt: new Date().toISOString() });
      setFromCache(false);
    } catch {
      // Network unavailable — try cache
      const cached = await loadFromCache(fincaId);
      if (cached) {
        setData(cached);
        setFromCache(true);
      } else {
        setError('Sin conexión y sin datos guardados. Abre la ficha una vez con wifi.');
      }
    }
  }, [fincaId]);

  useEffect(() => {
    // On first load: show cached data immediately while fetching fresh
    loadFromCache(fincaId).then((cached) => {
      if (cached) {
        setData(cached);
        setFromCache(true);
        setLoading(false);
      }
      void load(true).finally(() => setLoading(false));
    });
  }, [fincaId, load]);

  async function onRefresh(): Promise<void> {
    setRefreshing(true);
    await load(false);
    setRefreshing(false);
  }

  async function onExportPdf(): Promise<void> {
    if (!data) return;
    setExporting(true);
    try {
      const activaCampana = data.campanas.find((c) => c.endDate === null) ?? null;
      await exportCuadernoPdf(
        data.finca,
        data.parcelas,
        activaCampana,
        data.actividades,
      );
    } catch (err) {
      Alert.alert(
        'Error al exportar',
        err instanceof Error ? err.message : 'No se pudo generar el PDF.',
      );
    } finally {
      setExporting(false);
    }
  }

  if (loading && !data) return <PantallaCargando forma="lista" />;

  if (error && !data) {
    return (
      <Screen>
        <View style={styles.center}>
          <IconCircle name="wifi-off" tone="neutral" size={64} />
          <Text style={styles.errorTitle}>Sin datos guardados</Text>
          <Text style={styles.errorBody}>{error}</Text>
        </View>
      </Screen>
    );
  }

  if (!data) return <Screen />;

  const { finca, parcelas, campanas, actividades } = data;
  const activaCampana = campanas.find((c) => c.endDate === null);
  const recentCampanas = campanas
    .filter((c) => c.endDate !== null)
    .sort((a, b) => (b.startDate > a.startDate ? 1 : -1))
    .slice(0, 3);

  // Unique operators across all recorded phytosanitary activities
  const operators = new Map<string, string | null>();
  for (const a of actividades) {
    if (a.fitosanitario?.operadorNombre) {
      operators.set(a.fitosanitario.operadorNombre, a.fitosanitario.operadorCarnet ?? null);
    }
  }

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Status + export */}
        <View style={styles.topRow}>
          <View style={[styles.status, fromCache ? styles.statusOffline : styles.statusOnline]}>
            <Icon
              name={fromCache ? 'cloud-off-outline' : 'cloud-check-outline'}
              size={14}
              color={fromCache ? '#7A5000' : theme.colors.primary}
            />
            <Text style={[styles.statusText, { color: fromCache ? '#7A5000' : theme.colors.primary }]}>
              {fromCache ? `Guardado · ${fmtCacheAge(data.cachedAt)}` : 'Actualizado ahora'}
            </Text>
          </View>
          <PillButton
            icon="file-pdf-box"
            label="PDF CUE"
            variant="primary"
            onPress={() => void onExportPdf()}
            loading={exporting}
          />
        </View>

        {/* ── Explotación ── */}
        <View style={styles.section}>
          <SectionTitle icon="barn" title="Explotación" />
          <View style={styles.panel}>
            <InfoRow icon="home-outline" label="Nombre" value={finca.name} />
            <InfoRow icon="map-marker-radius" label="Parcelas registradas" value={String(parcelas.length)} />
          </View>
        </View>

        {/* ── Campañas ── */}
        <View style={styles.section}>
          <SectionTitle icon="calendar-range" title="Campañas" />
          <View style={styles.panel}>
            {activaCampana ? (
              <View style={styles.campanaActiva}>
                <View style={styles.activaBadge}>
                  <Icon name="play-circle-outline" size={12} color={theme.colors.primary} />
                  <Text style={styles.activaBadgeText}>Activa</Text>
                </View>
                <Text style={styles.campanaName}>{activaCampana.name}</Text>
                <Text style={styles.campanaDate}>{fmtDate(activaCampana.startDate)} → hoy</Text>
              </View>
            ) : (
              <Text style={styles.muted}>Sin campaña activa</Text>
            )}
            {recentCampanas.map((c) => (
              <InfoRow
                key={c.id}
                icon="check-circle-outline"
                label={c.name}
                value={`${fmtDate(c.startDate)} → ${fmtDate(c.endDate)}`}
              />
            ))}
          </View>
        </View>

        {/* ── Parcelas SIGPAC ── */}
        <View style={styles.section}>
          <SectionTitle icon="map-marker-radius" title={`Parcelas (${parcelas.length})`} />
          {parcelas.length === 0 ? (
            <Text style={styles.empty}>Sin parcelas registradas.</Text>
          ) : (
            <View style={styles.panel}>
              {parcelas.map((p, i) => (
                <View key={p.id} style={[styles.parcelaFila, i > 0 ? styles.parcelaSeparada : null]}>
                  <View style={styles.flex}>
                    <Text style={styles.parcelaNombre} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.parcelaRef} numberOfLines={1}>
                      {p.sigpacRef
                        ? `SIGPAC ${p.sigpacRef.provincia} · ${p.sigpacRef.municipio} · pol. ${p.sigpacRef.poligono} · parc. ${p.sigpacRef.parcela}${p.sigpacRef.recinto ? ` · rec. ${p.sigpacRef.recinto}` : ''}`
                        : 'Sin referencia SIGPAC'}
                    </Text>
                  </View>
                  {p.areaHa !== null ? (
                    <Text style={styles.parcelaHa}>{p.areaHa.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ha</Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ── Tratamientos fitosanitarios (últimos 90 días) ── */}
        <View style={styles.section}>
          <SectionTitle icon="spray" title={`Fitosanitarios · 90 días (${actividades.length})`} />
          {actividades.length === 0 ? (
            <Text style={styles.empty}>
              Sin tratamientos fitosanitarios registrados en los últimos 90 días.
            </Text>
          ) : (
            actividades.map((a) => {
              const f = a.fitosanitario;
              if (!f) {
                // Tratamiento del formulario del cuaderno sin datos del formato antiguo.
                return (
                  <View key={a.id} style={[styles.panel, styles.stacked]}>
                    <View style={styles.itemHeader}>
                      <IconCircle name="spray" size={32} />
                      <View style={styles.flex}>
                        <Text style={styles.itemTitle}>{fmtDate(a.performedAt)}</Text>
                      </View>
                      {estados[a.id] ? <EstadoCuePill estado={estados[a.id]!} /> : null}
                    </View>
                    {a.datosCue ? <TratamFitoResumen datos={a.datosCue as TratamFitoDatos} /> : null}
                  </View>
                );
              }
              return (
                <View key={a.id} style={[styles.panel, styles.stacked]}>
                  <View style={styles.itemHeader}>
                    <IconCircle name="spray" size={32} />
                    <View style={styles.flex}>
                      <Text style={styles.itemTitle}>{fmtDate(a.performedAt)}</Text>
                      {a.description ? (
                        <Text style={styles.itemMeta} numberOfLines={1}>
                          {a.description}
                        </Text>
                      ) : null}
                    </View>
                    {estados[a.id] ? <EstadoCuePill estado={estados[a.id]!} /> : null}
                  </View>
                  <InfoRow label="Producto" value={f.productoComercial} />
                  <InfoRow label="Nº registro" value={f.numeroRegistro} />
                  {f.materiaActiva ? <InfoRow label="Materia activa" value={f.materiaActiva} /> : null}
                  <InfoRow label="Dosis" value={`${String(f.dosis).replace('.', ',')} ${f.dosisUnidad}`} />
                  <InfoRow label="Plaga objetivo" value={f.plagaObjetivo} />
                  <InfoRow label="Plazo seguridad" value={`${f.plazoSeguridadDias} días`} />
                  {f.volumenCaldoLHa !== null && f.volumenCaldoLHa !== undefined ? (
                    <InfoRow label="Volumen caldo" value={`${f.volumenCaldoLHa} L/ha`} />
                  ) : null}
                  {f.operadorNombre ? <InfoRow label="Operador" value={f.operadorNombre} /> : null}
                  {f.operadorCarnet ? <InfoRow label="Carnet" value={f.operadorCarnet} /> : null}
                </View>
              );
            })
          )}
        </View>

        {/* ── Operadores registrados ── */}
        {operators.size > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon="account-hard-hat" title="Operadores / aplicadores" />
            <View style={styles.panel}>
              {[...operators.entries()].map(([nombre, carnet]) => (
                <InfoRow
                  key={nombre}
                  icon="account-outline"
                  label={nombre}
                  value={carnet ?? 'Sin carnet'}
                  valueColor={carnet ? undefined : theme.colors.textMuted}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.footer}>
          <Icon name="file-document-check-outline" size={18} color={theme.colors.textMuted} />
          <Text style={styles.footerText}>CampoLivo · Ficha de inspección fitosanitaria</Text>
          <Text style={styles.footerText}>Campos según RD 1311/2012 y RD 1054/2022 (SIEX/CUE)</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  flex: { flex: 1, minWidth: 0 },
  parcelaFila: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  parcelaSeparada: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border, paddingTop: theme.spacing.sm },
  parcelaNombre: { ...typography.bodyMedium, fontSize: 14, color: theme.colors.text },
  parcelaRef: { ...typography.body, fontSize: 12, color: theme.colors.textMuted },
  parcelaHa: { ...typography.label, fontSize: 13, color: theme.colors.text },
  scroll: { paddingBottom: theme.spacing.xl },
  section: { marginTop: theme.spacing.lg },
  errorTitle: {
    ...typography.headline,
    fontSize: 18,
    color: theme.colors.text,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  errorBody: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    flexShrink: 1,
  },
  statusOnline: { backgroundColor: 'rgba(62, 82, 25, 0.10)' },
  statusOffline: { backgroundColor: '#FFF3CD' },
  statusText: {
    ...typography.label,
    fontSize: 12,
  },

  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  stacked: { marginBottom: theme.spacing.sm },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  itemTitle: {
    ...typography.headline,
    fontSize: 15,
    color: theme.colors.text,
  },
  itemMeta: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
  },

  muted: {
    ...typography.body,
    fontSize: 13,
    color: theme.colors.textMuted,
    paddingVertical: theme.spacing.xs,
  },
  empty: {
    ...typography.body,
    color: theme.colors.textMuted,
    lineHeight: 20,
  },

  // Campañas
  campanaActiva: { paddingVertical: theme.spacing.xs },
  activaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    backgroundColor: 'rgba(62, 82, 25, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    marginBottom: 4,
  },
  activaBadgeText: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.primary,
  },
  campanaName: {
    ...typography.headline,
    fontSize: 15,
    color: theme.colors.text,
  },
  campanaDate: {
    ...typography.body,
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },

  footer: {
    marginTop: theme.spacing.xl,
    alignItems: 'center',
    gap: 2,
  },
  footerText: {
    ...typography.body,
    fontSize: 11,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
});
