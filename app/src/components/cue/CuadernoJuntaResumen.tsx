import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { ListRow } from '@/components/ListRow';
import { actualizarRecordatorioJunta } from '@/services/notifications.service';
import { type ResumenExplotacionCue, cueService } from '@/services/cue.service';
import { type Explotacion, explotacionesService } from '@/services/explotaciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

interface Props {
  fincaId: string;
  /** null si la finca aún no está enlazada con su explotación. */
  explotacionId: string | null;
  /** Cambia cada vez que la pantalla vuelve a cargar, para refrescar el resumen. */
  recarga: unknown;
  onAbrirEnvios: (explotacionId: string) => void;
  /** Datos de la explotación (y traer recintos). */
  onAbrirExplotacion: (explotacionId: string) => void;
  onCrearExplotacion: () => void;
  onPrevencionPlagas: (explotacionId: string) => void;
  /** La finca se acaba de enlazar con una explotación: hay que recargarla. */
  onEnlazada: () => void;
}

function textoResumen(r: ResumenExplotacionCue): string {
  const partes = [
    r.porEstado.lista ? `${r.porEstado.lista} para enviar` : null,
    r.porEstado.rechazada ? `${r.porEstado.rechazada} rechazada${r.porEstado.rechazada === 1 ? '' : 's'}` : null,
    r.porEstado.incompleta ? `${r.porEstado.incompleta} con datos por completar` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Todo enviado';
}

/** Todo lo de la Junta de una finca, a la vista: envíos, explotación, recintos y prevención de plagas. */
export function CuadernoJuntaResumen({
  fincaId,
  explotacionId,
  recarga,
  onAbrirEnvios,
  onAbrirExplotacion,
  onCrearExplotacion,
  onPrevencionPlagas,
  onEnlazada,
}: Props): JSX.Element {
  const [resumen, setResumen] = useState<ResumenExplotacionCue | null>(null);
  const [propias, setPropias] = useState<Explotacion[]>([]);
  const [enlazando, setEnlazando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    if (explotacionId) {
      cueService
        .resumenExplotacion(explotacionId)
        .then((r) => {
          if (cancelado) return;
          setResumen(r);
          void actualizarRecordatorioJunta(explotacionId, r.pendientes).catch(() => undefined);
        })
        .catch(() => !cancelado && setResumen(null));
    } else {
      explotacionesService
        .list()
        .then((l) => !cancelado && setPropias(l.filter((e) => e.esDueno)))
        .catch(() => undefined);
    }
    return () => {
      cancelado = true;
    };
  }, [explotacionId, recarga]);

  async function enlazar(id: string): Promise<void> {
    setEnlazando(true);
    setError(null);
    try {
      await explotacionesService.vincularFinca(id, fincaId);
      onEnlazada();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido enlazar.');
    } finally {
      setEnlazando(false);
    }
  }

  if (!explotacionId) {
    return (
      <View>
        <Text style={styles.ayuda}>
          Conecta esta finca con tu explotación del Registro de la Junta (REA) para traer tus recintos y enviar el
          cuaderno.
        </Text>
        {propias.length > 0 ? (
          <>
            <Text style={styles.titulo}>¿Es de una de tus explotaciones?</Text>
            <View style={styles.chips}>
              {propias.map((e) => (
                <Chip
                  key={e.id}
                  icon="barn"
                  label={e.entorno === 'integracion' ? `${e.nombre} (pruebas)` : e.nombre}
                  selected={false}
                  onPress={() => !enlazando && void enlazar(e.id)}
                />
              ))}
            </View>
          </>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PuntoGuia id="junta-conectar">
          <ListRow
            icon="link-variant-plus"
            title="Conectar con la Junta"
            meta="Crea tu explotación con tu NIF y el código REA."
            onPress={onCrearExplotacion}
          />
        </PuntoGuia>
      </View>
    );
  }

  return (
    <View>
      <PuntoGuia id="junta-enviar">
        <ListRow
          icon="cloud-upload-outline"
          title="Enviar a la Junta"
          meta={resumen ? textoResumen(resumen) : 'Cargando…'}
          onPress={() => onAbrirEnvios(explotacionId)}
        />
      </PuntoGuia>
      <ListRow
        icon="file-certificate-outline"
        title="Tu explotación y sus recintos"
        meta="Datos del Registro (REA) y traer tus recintos de la Junta."
        onPress={() => onAbrirExplotacion(explotacionId)}
      />
      <ListRow
        icon="shield-bug-outline"
        title="Prevención de plagas del año"
        meta="Lo que haces durante el año para evitar plagas (rotación, trampas…). La Junta lo pide una vez al año."
        metaLines={3}
        onPress={() => onPrevencionPlagas(explotacionId)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ayuda: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginBottom: theme.spacing.sm },
  titulo: { ...typography.label, color: theme.colors.text, marginBottom: theme.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  error: { color: theme.colors.danger, fontSize: 13, marginBottom: theme.spacing.sm },
});
