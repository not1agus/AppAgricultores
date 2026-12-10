import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { ListRow } from '@/components/ListRow';
import { type ResumenExplotacionCue, cueService } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

interface Props {
  /** null si la finca aún no está enlazada con su explotación. */
  explotacionId: string | null;
  /** Cambia cada vez que la pantalla vuelve a cargar, para refrescar el resumen. */
  recarga: unknown;
  onAbrirEnvios: (explotacionId: string) => void;
  onEnlazar: () => void;
}

function textoResumen(r: ResumenExplotacionCue): string {
  const partes = [
    r.porEstado.lista ? `${r.porEstado.lista} para enviar` : null,
    r.porEstado.rechazada ? `${r.porEstado.rechazada} rechazada${r.porEstado.rechazada === 1 ? '' : 's'}` : null,
    r.porEstado.incompleta ? `${r.porEstado.incompleta} con datos por completar` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Todo enviado';
}

/** Acceso a los envíos a la Junta desde la finca, con lo que hay pendiente. */
export function CuadernoJuntaResumen({ explotacionId, recarga, onAbrirEnvios, onEnlazar }: Props): JSX.Element {
  const [resumen, setResumen] = useState<ResumenExplotacionCue | null>(null);

  useEffect(() => {
    if (!explotacionId) return;
    let cancelado = false;
    cueService
      .resumenExplotacion(explotacionId)
      .then((r) => !cancelado && setResumen(r))
      .catch(() => !cancelado && setResumen(null));
    return () => {
      cancelado = true;
    };
  }, [explotacionId, recarga]);

  if (!explotacionId) {
    return (
      <ListRow
        icon="cloud-upload-outline"
        title="Cuaderno de la Junta"
        meta="Enlaza esta finca con su explotación para enviar tus tratamientos."
        onPress={onEnlazar}
      />
    );
  }

  const pendiente = (resumen?.porEstado.lista ?? 0) + (resumen?.porEstado.rechazada ?? 0) > 0;
  return (
    <ListRow
      icon="cloud-upload-outline"
      title="Envíos a la Junta"
      meta={resumen ? textoResumen(resumen) : 'Cargando…'}
      below={
        pendiente ? (
          <Text style={{ ...typography.label, fontSize: 12, color: theme.colors.primary }}>Enviar</Text>
        ) : undefined
      }
      onPress={() => onAbrirEnvios(explotacionId)}
    />
  );
}
