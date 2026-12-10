import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { type CambioActividad, actividadesService } from '@/services/actividades.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const NOMBRES: Record<string, string> = {
  type: 'tipo',
  performed_at: 'fecha',
  description: 'descripción',
  cost_eur: 'coste',
  photos: 'fotos',
  fitosanitario: 'datos del tratamiento',
  datos_cue: 'datos del cuaderno',
  campana_id: 'campaña',
  parcela_id: 'parcela',
  superficie_ha: 'superficie',
  datos: 'datos de la parcela',
};

function describir(c: CambioActividad): string {
  if (c.tabla === 'actividad_dgcs') {
    return c.operacion === 'INSERT' ? 'Añadió una parcela (DGC)' : c.operacion === 'DELETE' ? 'Quitó una parcela (DGC)' : 'Cambió una parcela (DGC)';
  }
  if (c.operacion === 'INSERT') return 'Creó la anotación';
  const campos = c.campos.map((k) => NOMBRES[k] ?? k);
  return campos.length ? `Cambió ${campos.join(', ')}` : 'Guardó sin cambios';
}

/** Quién cambió la anotación y cuándo (registro de cambios del cuaderno). */
export function HistorialActividad({ actividadId, recarga }: { actividadId: string; recarga?: number }): JSX.Element | null {
  const [cambios, setCambios] = useState<CambioActividad[] | null>(null);

  useEffect(() => {
    let cancelado = false;
    actividadesService
      .historial(actividadId)
      .then((c) => {
        if (!cancelado) setCambios(c);
      })
      .catch(() => {
        if (!cancelado) setCambios(null);
      });
    return () => {
      cancelado = true;
    };
  }, [actividadId, recarga]);

  if (!cambios || cambios.length === 0) return null;
  return (
    <View style={styles.lista}>
      {cambios.map((c, i) => (
        <View key={`${c.cambiadoAt}-${i}`} style={styles.fila}>
          <Text style={styles.texto}>{describir(c)}</Text>
          <Text style={styles.meta}>
            {new Date(c.cambiadoAt).toLocaleString('es-ES')}
            {c.usuarioEmail ? ` · ${c.usuarioEmail}` : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: theme.spacing.sm },
  fila: { gap: 2 },
  texto: { ...typography.body, color: theme.colors.text },
  meta: { ...typography.label, color: theme.colors.textMuted },
});
