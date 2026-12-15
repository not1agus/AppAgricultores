import { MaterialCommunityIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ConexionJunta } from '@/components/cue/ConexionJunta';
import { EstadoCuePill } from '@/components/cue/EstadoCuePill';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { type EnviosExplotacionCue, type EstadoCue, cueService } from '@/services/cue.service';
import { TEXTO_VIA } from '@/services/iuws.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'EnvioCue'>;

const ORDEN: EstadoCue[] = ['incompleta', 'lista', 'rechazada', 'enviada', 'aceptada'];

const RESULTADO: Record<string, string> = {
  OK: 'Aceptado por la Junta',
  PARCIAL: 'Aceptado en parte',
  FALLO: 'Rechazado por la Junta',
};

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
const finDeMes = (aaaammdd: string) => new Date(`${aaaammdd}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

/**
 * Envío manual del cuaderno de la explotación a la Junta: qué hay pendiente, el botón
 * "Enviar a la Junta", los envíos hechos y las anotaciones rechazadas con su motivo.
 */
export function EnvioCueScreen({ route, navigation }: Props): JSX.Element {
  const { explotacionId } = route.params;
  const [datos, setDatos] = useState<EnviosExplotacionCue | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [comprobando, setComprobando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const comprobar = useCallback(async () => {
    setComprobando(true);
    try {
      setDatos(await cueService.comprobar(explotacionId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo preguntar a la Junta');
    } finally {
      setComprobando(false);
    }
  }, [explotacionId]);

  // Al abrir: lo guardado y, si hay envíos sin respuesta, se pregunta a la Junta una vez.
  useEffect(() => {
    let cancelado = false;
    cueService
      .envios(explotacionId)
      .then((d) => {
        if (cancelado) return;
        setDatos(d);
        if (d.envios.some((e) => e.codigoResultado === null)) void comprobar();
      })
      .catch((e: unknown) => !cancelado && setError(e instanceof Error ? e.message : 'No se pudieron cargar los envíos'))
      .finally(() => !cancelado && setCargando(false));
    return () => {
      cancelado = true;
    };
  }, [explotacionId, comprobar]);

  async function enviar(): Promise<void> {
    setEnviando(true);
    setError(null);
    setAviso(null);
    try {
      const r = await cueService.enviar(explotacionId);
      setAviso(
        r.enviadas === 0
          ? 'No había nada nuevo que enviar.'
          : `Enviadas ${r.enviadas} ${r.enviadas === 1 ? 'anotación' : 'anotaciones'}. La Junta tarda unos minutos en procesarlas: vuelve luego para ver la respuesta.`,
      );
      setDatos(await cueService.envios(explotacionId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar a la Junta');
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  const resumen = datos?.resumen;
  const porEnviar = (resumen?.porEstado.lista ?? 0) + (resumen?.porEstado.rechazada ?? 0) + (datos?.pendientesDeBorrar ?? 0);
  const sinRespuesta = datos?.envios.some((e) => e.codigoResultado === null) ?? false;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <FormHeader icon="cloud-upload-outline" title="Envíos a la Junta" />

        {datos?.recordatorio ? (
          <View style={styles.recordatorio}>
            <MaterialCommunityIcons name="calendar-alert" size={20} color="#8A5F12" />
            <Text style={styles.recordatorioTexto}>
              Quedan anotaciones sin enviar. El plazo de este mes acaba el {finDeMes(datos.resumen.plazo)}.
            </Text>
          </View>
        ) : null}

        <FormSection icon="clipboard-list-outline" title="Tus anotaciones" hint="Cómo están frente al cuaderno de la Junta.">
          {resumen && ORDEN.some((e) => resumen.porEstado[e]) ? (
            ORDEN.filter((e) => resumen.porEstado[e]).map((e) => (
              <View key={e} style={styles.fila}>
                <EstadoCuePill estado={e} />
                <Text style={styles.numero}>{resumen.porEstado[e]}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.nota}>Todavía no hay anotaciones que vayan al cuaderno de la Junta.</Text>
          )}
          {datos?.pendientesDeBorrar ? (
            <Text style={styles.nota}>
              Borradas en Campolivo, pendientes de borrar en la Junta: {datos.pendientesDeBorrar}
            </Text>
          ) : null}
          {resumen?.porEstado.incompleta ? (
            <Text style={styles.nota}>Las que tienen "Falta información" no se envían: complétalas desde cada anotación.</Text>
          ) : null}
        </FormSection>

        <FormSection icon="account-key-outline" title="Tu conexión con la Junta">
          <ConexionJunta explotacionId={explotacionId} />
        </FormSection>

        <PuntoGuia id="envio-enviar">
        <FormSection icon="send-outline" title="Enviar">
          {datos?.puedeEnviar ? (
            <>
              <Button
                title={porEnviar ? `Enviar a la Junta (${porEnviar})` : 'Enviar a la Junta'}
                icon="cloud-upload-outline"
                loading={enviando}
                disabled={porEnviar === 0}
                onPress={() => void enviar()}
              />
              <Text style={styles.nota}>Se manda todo lo que está "Lista para enviar", lo rechazado y lo borrado.</Text>
            </>
          ) : (
            <Text style={styles.nota}>Solo el dueño de la explotación, o quien tenga su permiso, puede enviar a la Junta.</Text>
          )}
          {aviso ? <Text style={styles.ok}>{aviso}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </FormSection>
        </PuntoGuia>

        {datos?.rechazos.length ? (
          <FormSection icon="alert-circle-outline" title="Rechazadas por la Junta" hint="Corrígelas y vuelve a enviar.">
            {datos.rechazos.map((r) => {
              const contenido = (
                <View style={styles.rechazo}>
                  <MaterialCommunityIcons name="close-circle-outline" size={18} color={theme.colors.danger} />
                  <Text style={styles.texto}>{r.motivo}</Text>
                  {r.actividadId && r.fincaId ? <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} /> : null}
                </View>
              );
              return r.actividadId && r.fincaId ? (
                <Pressable
                  key={r.parteId}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('ActividadDetail', { actividadId: r.actividadId!, fincaId: r.fincaId! })}
                >
                  {contenido}
                </Pressable>
              ) : (
                <View key={r.parteId}>{contenido}</View>
              );
            })}
          </FormSection>
        ) : null}

        <FormSection icon="history" title="Envíos hechos">
          {datos?.envios.length ? (
            datos.envios.map((e) => (
              <View key={e.id} style={styles.fila}>
                <View style={styles.envioTextos}>
                  <Text style={styles.texto}>
                    {fecha(e.enviadoAt)} · {e.anotaciones} {e.anotaciones === 1 ? 'anotación' : 'anotaciones'}
                  </Text>
                  <Text style={styles.via}>{TEXTO_VIA[e.via]}</Text>
                </View>
                <Text style={[styles.estadoEnvio, e.codigoResultado === 'FALLO' ? styles.error : e.codigoResultado ? styles.ok : styles.nota]}>
                  {e.codigoResultado ? RESULTADO[e.codigoResultado] ?? e.codigoResultado : 'Esperando a la Junta'}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.nota}>Aún no has enviado nada a la Junta.</Text>
          )}
          {sinRespuesta ? (
            <Button title="Comprobar respuesta" icon="refresh" variant="secondary" loading={comprobando} onPress={() => void comprobar()} />
          ) : null}
        </FormSection>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm },
  rechazo: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.xs, paddingVertical: theme.spacing.xs },
  numero: { ...typography.bodyMedium, color: theme.colors.text },
  texto: { ...typography.body, color: theme.colors.text, flex: 1 },
  estadoEnvio: { ...typography.label, fontSize: 12 },
  envioTextos: { flex: 1 },
  via: { ...typography.body, fontSize: 12, color: theme.colors.textMuted },
  nota: { ...typography.body, fontSize: 13, color: theme.colors.textMuted },
  ok: { ...typography.body, color: theme.colors.primary },
  error: { ...typography.body, color: theme.colors.danger },
  recordatorio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: '#8A5F121F',
  },
  recordatorioTexto: { ...typography.body, color: '#8A5F12', flex: 1 },
});
