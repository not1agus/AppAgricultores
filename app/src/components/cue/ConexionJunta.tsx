import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { type EstadoConexionJunta, iuwsService } from '@/services/iuws.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const hora = (iso: string) => new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });

/**
 * «Identificarme en la Junta»: el agricultor se identifica en la web de la Junta con su
 * certificado o Cl@ve y Campolivo envía con su propio permiso, que dura un día.
 */
export function ConexionJunta({ explotacionId }: { explotacionId: string }): JSX.Element {
  const [estado, setEstado] = useState<EstadoConexionJunta | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [esperando, setEsperando] = useState(false);

  const cargar = useCallback(() => {
    iuwsService
      .conexion()
      .then(setEstado)
      .catch(() => setEstado(null));
  }, []);

  useEffect(cargar, [cargar]);

  async function conectar(): Promise<void> {
    setAbriendo(true);
    setError(null);
    try {
      const { url } = await iuwsService.conectar(explotacionId);
      await Linking.openURL(url);
      setEsperando(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido abrir la web de la Junta');
    } finally {
      setAbriendo(false);
    }
  }

  const conectado = estado?.conectado === true;
  return (
    <View style={styles.caja}>
      <View style={styles.fila}>
        <MaterialCommunityIcons
          name={conectado ? 'check-circle-outline' : 'link-variant-off'}
          size={20}
          color={conectado ? theme.colors.primary : theme.colors.textMuted}
        />
        <Text style={styles.texto}>
          {conectado
            ? `Conectado con la Junta hasta el ${hora(estado.caducaAt!)}. Los envíos van con tu propio permiso.`
            : estado?.caducaAt
              ? 'Tu conexión con la Junta ha caducado (dura un día).'
              : 'No te has identificado en la Junta con tu certificado o Cl@ve.'}
        </Text>
      </View>
      {!conectado ? (
        <>
          <Button title="Identificarme en la Junta" icon="login" variant="secondary" loading={abriendo} onPress={() => void conectar()} />
          <Text style={styles.nota}>
            Se abre la web de la Junta para identificarte; sirve para un día. Cuando termines, vuelve aquí. Si no te
            identificas, Campolivo envía como entidad, siempre que hayas firmado la autorización a Campolivo (mira «Ayuda»).
          </Text>
        </>
      ) : null}
      {esperando && !conectado ? (
        <Button title="Ya me he identificado" icon="refresh" variant="ghost" onPress={cargar} />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: theme.spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  texto: { ...typography.body, color: theme.colors.text, flex: 1 },
  nota: { ...typography.body, fontSize: 13, color: theme.colors.textMuted },
  error: { ...typography.body, color: theme.colors.danger },
});
