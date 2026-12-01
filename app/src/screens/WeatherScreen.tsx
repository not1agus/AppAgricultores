import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconCircle, IconName } from '@/components/IconCircle';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import { FROST_BLUE, forecastIcon } from '@/components/weatherIcons';
import type { MainStackParamList } from '@/navigation/types';
import {
  AemetAlert,
  AlertLevel,
  DailyForecast,
  WeatherAlerts,
  WeatherForecast,
  weatherService,
} from '@/services/weather.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'Weather'>;

// ─── Cache ────────────────────────────────────────────────────────────────────

const FORECAST_CACHE_PREFIX = 'weather_forecast_v1_';
const ALERTS_CACHE_KEY = 'weather_alerts_v1';
const FORECAST_TTL_MS = 2 * 60 * 60 * 1000; // 2 h
const ALERTS_TTL_MS = 60 * 60 * 1000; // 1 h

interface CacheEntry<T> {
  data: T;
  savedAt: number;
}

async function readCache<T>(key: string, ttl: number): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (Date.now() - entry.savedAt > ttl) return null;
    return entry.data;
  } catch {
    return null;
  }
}

async function writeCache<T>(key: string, data: T): Promise<void> {
  try {
    const entry: CacheEntry<T> = { data, savedAt: Date.now() };
    await AsyncStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // best-effort
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function fmtDay(iso: string): { dayName: string; dateStr: string; isToday: boolean } {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date();
  const isToday =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  return {
    dayName: isToday ? 'Hoy' : DAYS_ES[d.getDay()]!,
    dateStr: `${d.getDate()} ${MONTHS_ES[d.getMonth()]}`,
    isToday,
  };
}

const ALERT_STYLES: Record<AlertLevel, { bg: string; border: string; text: string; badge: string }> = {
  amarillo: { bg: '#FFFBEB', border: '#FCD34D', text: '#78350F', badge: '#D97706' },
  naranja:  { bg: '#FFF7ED', border: '#FB923C', text: '#7C2D12', badge: '#EA580C' },
  rojo:     { bg: '#FEF2F2', border: '#FCA5A5', text: '#7F1D1D', badge: '#DC2626' },
};

const LEVEL_LABELS: Record<AlertLevel, string> = {
  amarillo: 'AMARILLO',
  naranja: 'NARANJA',
  rojo: 'ROJO',
};

function fmtAlertDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_ES[d.getMonth()]} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function AlertBanner({ alert }: { alert: AemetAlert }): JSX.Element {
  const level = alert.level ?? 'amarillo';
  const c = ALERT_STYLES[level];
  return (
    <View style={[styles.alertCard, { backgroundColor: c.bg }]}>
      <View style={[styles.alertIcon, { backgroundColor: c.border }]}>
        <Icon name="alert" size={20} color={c.text} />
      </View>
      <View style={styles.flex}>
        <View style={styles.alertHeader}>
          <View style={[styles.alertBadge, { backgroundColor: c.badge }]}>
            <Text style={styles.alertBadgeText}>{LEVEL_LABELS[level]}</Text>
          </View>
          {alert.phenomenon ? (
            <Text style={[styles.alertPhenomenon, { color: c.text }]} numberOfLines={1}>
              {alert.phenomenon}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.alertTitle, { color: c.text }]}>{alert.title}</Text>
        <View style={styles.alertMetaRow}>
          <Icon name="map-marker-outline" size={12} color={c.text} />
          <Text style={[styles.alertMeta, { color: c.text }]}>
            {alert.area} · {fmtAlertDate(alert.publishedAt)}
          </Text>
        </View>
      </View>
    </View>
  );
}

function DayCard({ day }: { day: DailyForecast }): JSX.Element {
  const { dayName, dateStr, isToday } = fmtDay(day.date);
  const fg = isToday ? theme.colors.primaryText : theme.colors.text;
  const muted = isToday ? 'rgba(255, 255, 255, 0.8)' : theme.colors.textMuted;
  const iconColor = day.frostRisk ? FROST_BLUE : isToday ? theme.colors.primaryText : theme.colors.primary;
  const content = (
    <>
      <View style={styles.dayHeader}>
        <View
          style={[
            styles.dayIcon,
            { backgroundColor: isToday ? 'rgba(255, 255, 255, 0.16)' : 'rgba(62, 82, 25, 0.10)' },
          ]}
        >
          <Icon name={forecastIcon(day)} size={22} color={iconColor} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.dayName, { color: fg }]}>{dayName}</Text>
          <Text style={[styles.dayDate, { color: muted }]}>{dateStr}</Text>
        </View>
        <Text style={[styles.tempBig, { color: fg }]}>
          {Math.round(day.tempMaxC)}°
          <Text style={[styles.tempMin, { color: muted }]}> / {Math.round(day.tempMinC)}°</Text>
        </Text>
      </View>
      {day.frostRisk ? (
        <View style={styles.frostBadge}>
          <Icon name="snowflake" size={12} color="#1D4ED8" />
          <Text style={styles.frostBadgeText}>Riesgo de helada</Text>
        </View>
      ) : null}
      <View style={styles.dayStats}>
        <Stat icon="water-outline" label="Lluvia" value={`${day.precipitationMm.toFixed(1)} mm`} fg={fg} muted={muted} />
        <Stat icon="weather-windy" label="Viento máx." value={`${Math.round(day.windSpeedMaxKmh)} km/h`} fg={fg} muted={muted} />
        {day.et0Mm !== null ? (
          <Stat icon="sprout-outline" label="ET₀" value={`${day.et0Mm.toFixed(1)} mm`} fg={fg} muted={muted} />
        ) : null}
      </View>
    </>
  );

  // DESIGN.md hero treatment for "today": the gradient card stands out
  // without needing a border (No-Line rule).
  if (isToday) {
    return (
      <LinearGradient
        colors={[theme.colors.primary, theme.colors.primaryContainer]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.dayCard}
      >
        {content}
      </LinearGradient>
    );
  }
  return <View style={[styles.dayCard, styles.daySurface]}>{content}</View>;
}

function Stat({
  icon,
  label,
  value,
  fg,
  muted,
}: {
  icon: IconName;
  label: string;
  value: string;
  fg: string;
  muted: string;
}): JSX.Element {
  return (
    <View style={styles.statItem}>
      <Icon name={icon} size={16} color={muted} />
      <View>
        <Text style={[styles.statLabel, { color: muted }]}>{label}</Text>
        <Text style={[styles.statValue, { color: fg }]}>{value}</Text>
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function WeatherScreen({ route }: Props): JSX.Element {
  const { fincaId, lat, lon } = route.params;

  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [alerts, setAlerts] = useState<AemetAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [alertsFromCache, setAlertsFromCache] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);

  const forecastCacheKey = `${FORECAST_CACHE_PREFIX}${fincaId}`;

  const fetchAll = useCallback(async (force = false): Promise<void> => {
    // Load from cache first on initial load
    if (!force) {
      const [cachedForecast, cachedAlerts] = await Promise.all([
        readCache<WeatherForecast>(forecastCacheKey, FORECAST_TTL_MS),
        readCache<WeatherAlerts>(ALERTS_CACHE_KEY, ALERTS_TTL_MS),
      ]);
      if (cachedForecast) {
        setForecast(cachedForecast);
        setFromCache(true);
      }
      if (cachedAlerts) {
        setAlerts(cachedAlerts.alerts);
        setAlertsFromCache(true);
      }
      if (cachedForecast && cachedAlerts) {
        setLoading(false);
      }
    }

    // Fetch fresh data
    try {
      const [freshForecast, freshAlerts] = await Promise.allSettled([
        weatherService.getForecast(lat, lon),
        weatherService.getAlerts(),
      ]);

      if (freshForecast.status === 'fulfilled') {
        setForecast(freshForecast.value);
        setFromCache(false);
        await writeCache(forecastCacheKey, freshForecast.value);
      }
      if (freshAlerts.status === 'fulfilled') {
        setAlerts(freshAlerts.value.alerts);
        setAlertsFromCache(false);
        await writeCache(ALERTS_CACHE_KEY, freshAlerts.value);
        setFetchedAt(new Date(freshAlerts.value.fetchedAt));
      }
      if (freshForecast.status === 'rejected' && freshAlerts.status === 'rejected') {
        if (!forecast) {
          setError('Sin conexión. Abre la pantalla con wifi para ver el tiempo.');
        }
      }
    } catch {
      // individual errors handled above with allSettled
    }
  }, [fincaId, lat, lon, forecastCacheKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void fetchAll(false).finally(() => setLoading(false));
  }, [fetchAll]);

  async function onRefresh(): Promise<void> {
    setRefreshing(true);
    try {
      await fetchAll(true);
    } finally {
      setRefreshing(false);
    }
  }

  if (loading && !forecast) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (error && !forecast) {
    return (
      <Screen>
        <View style={styles.center}>
          <IconCircle name="wifi-off" tone="neutral" size={64} />
          <Text style={styles.errorText}>{error}</Text>
          <PillButton
            icon="refresh"
            label="Reintentar"
            onPress={() => {
              setError(null);
              setLoading(true);
              void fetchAll(true).finally(() => setLoading(false));
            }}
          />
        </View>
      </Screen>
    );
  }

  const redAlerts = alerts.filter((a) => a.level === 'rojo');
  const orangeAlerts = alerts.filter((a) => a.level === 'naranja');
  const yellowAlerts = alerts.filter((a) => a.level === 'amarillo');
  const sortedAlerts = [...redAlerts, ...orangeAlerts, ...yellowAlerts];

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={theme.colors.primary}
          />
        }
      >
        <SectionTitle icon="alert-outline" title="Alertas AEMET" />
        {sortedAlerts.length === 0 ? (
          <View style={styles.noAlertsCard}>
            <Icon name="check-circle-outline" size={22} color={theme.colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.noAlertsText}>Sin alertas activas</Text>
              {alertsFromCache ? (
                <Text style={styles.cacheNote}>Datos guardados · tira para actualizar</Text>
              ) : fetchedAt ? (
                <Text style={styles.cacheNote}>
                  Actualizado {fmtAlertDate(fetchedAt.toISOString())}
                </Text>
              ) : null}
            </View>
          </View>
        ) : (
          <>
            {sortedAlerts.map((a) => (
              <AlertBanner key={a.id} alert={a} />
            ))}
            {alertsFromCache ? (
              <Text style={styles.cacheNote}>Alertas guardadas · tira para actualizar</Text>
            ) : null}
          </>
        )}

        {forecast && forecast.daily.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon="weather-partly-cloudy" title="Previsión 7 días" />
            {fromCache ? (
              <Text style={styles.cacheNote}>Datos guardados · tira para actualizar</Text>
            ) : null}
            {forecast.daily.map((day) => (
              <DayCard key={day.date} day={day} />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  flex: { flex: 1, minWidth: 0 },
  section: { marginTop: theme.spacing.lg },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  errorText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  cacheNote: {
    ...typography.body,
    fontSize: 11,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.sm,
  },

  // Alerts
  noAlertsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  noAlertsText: {
    ...typography.headline,
    color: theme.colors.primary,
    fontSize: 14,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  alertBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  alertBadgeText: {
    ...typography.label,
    color: '#fff',
    fontSize: 11,
    letterSpacing: 0.5,
  },
  alertPhenomenon: {
    ...typography.headline,
    fontSize: 12,
    flexShrink: 1,
  },
  alertTitle: {
    ...typography.bodyMedium,
    fontSize: 13,
    marginBottom: 4,
    lineHeight: 18,
  },
  alertMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  alertMeta: {
    ...typography.body,
    fontSize: 11,
    opacity: 0.8,
  },

  // Forecast day cards
  dayCard: {
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  daySurface: { backgroundColor: theme.colors.surface },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  dayIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayName: {
    ...typography.headline,
    fontSize: 16,
  },
  dayDate: {
    ...typography.body,
    fontSize: 12,
    marginTop: 1,
  },
  tempBig: {
    ...typography.display,
    fontSize: 24,
  },
  tempMin: {
    ...typography.headline,
    fontSize: 16,
  },
  frostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: theme.spacing.sm,
  },
  frostBadgeText: {
    ...typography.label,
    color: '#1D4ED8',
    fontSize: 11,
  },
  dayStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.md,
  },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: {
    ...typography.label,
    fontSize: 11,
  },
  statValue: {
    ...typography.bodyMedium,
    fontSize: 13,
  },
});
