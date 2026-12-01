import type { IconName } from '@/components/IconCircle';
import type { DailyForecast } from '@/services/weather.service';

/** Azul de helada; el único color "frío" de la app. */
export const FROST_BLUE = '#4A90D9';

/**
 * Icono del día a partir de los datos reales de la previsión: helada,
 * lluvia (≥ 1 mm) o, si no hay ninguna de las dos, solo temperatura. No
 * pintamos "sol" porque la previsión no trae nubosidad y sería inventarlo.
 */
export function forecastIcon(day: DailyForecast): IconName {
  if (day.frostRisk) return 'snowflake';
  if (day.precipitationMm >= 1) return 'weather-rainy';
  return 'thermometer';
}
