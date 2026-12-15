import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { type Entorno, type ResumenRea, explotacionesService } from '@/services/explotaciones.service';
import { type Finca, fincasService } from '@/services/fincas.service';
import { TEXTO_VIA } from '@/services/iuws.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

interface Props {
  explotacionId: string;
  entorno: Entorno;
  fincaIds: string[];
  reaSincronizadoAt: string | null;
}

/** "14-900-0-0-38-46-1" → "Pol. 38 · Parc. 46 · Rec. 1" */
function recinto(referencia: string): string {
  const p = referencia.split('-');
  return p.length === 7 ? `Pol. ${p[4]} · Parc. ${p[5]} · Rec. ${p[6]}` : referencia;
}

function cultivo(c: number | null, v: number | null): string {
  if (c === null) return '';
  return ` · cultivo ${c}${v !== null ? `/${v}` : ''}`;
}

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Trae de la Junta (REA) los recintos de la explotación y los enlaza con las parcelas
 * de sus fincas por la referencia SIGPAC. Los recintos sin parcela se pueden crear.
 */
export function ReaSincronizar({ explotacionId, entorno, fincaIds, reaSincronizadoAt }: Props): JSX.Element {
  const [resumen, setResumen] = useState<ResumenRea | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fincas, setFincas] = useState<Finca[]>([]);
  const [fincaDestino, setFincaDestino] = useState<string | null>(fincaIds[0] ?? null);
  const [ultima, setUltima] = useState(reaSincronizadoAt);

  useEffect(() => {
    if (fincaIds.length < 2) return;
    fincasService
      .list()
      .then((todas) => setFincas(todas.filter((f) => fincaIds.includes(f.id))))
      .catch(() => undefined);
  }, [fincaIds]);

  async function traer(fincaIdParaNuevas?: string): Promise<void> {
    setCargando(true);
    setError(null);
    try {
      const r = await explotacionesService.sincronizarRea(explotacionId, fincaIdParaNuevas);
      setResumen(r);
      setUltima(r.sincronizadoAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron traer los recintos de la Junta');
    } finally {
      setCargando(false);
    }
  }

  if (entorno === 'produccion') {
    return <Text style={styles.nota}>De momento solo se pueden traer los recintos de las explotaciones de pruebas.</Text>;
  }
  if (fincaIds.length === 0) {
    return <Text style={styles.nota}>Enlaza antes una finca con esta explotación: sus parcelas son las que se emparejan con los recintos.</Text>;
  }

  const total = resumen ? resumen.enlazadas.length + resumen.sinParcela.length : 0;

  return (
    <View style={styles.caja}>
      {ultima ? <Text style={styles.nota}>Última vez: {fecha(ultima)}</Text> : null}
      <Button
        title="Traer mis recintos de la Junta"
        icon="cloud-download-outline"
        variant="secondary"
        loading={cargando}
        onPress={() => void traer()}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {resumen ? (
        <View style={styles.caja}>
          <Text style={styles.titulo}>
            {total} {total === 1 ? 'recinto' : 'recintos'} en la Junta · {resumen.enlazadas.length} con parcela en Campolivo
          </Text>
          <Text style={styles.nota}>Leído de la Junta: {TEXTO_VIA[resumen.via].toLowerCase()}</Text>
          {resumen.parcelasCreadas ? <Text style={styles.ok}>Parcelas creadas: {resumen.parcelasCreadas}</Text> : null}
          {resumen.dgcsNuevas || resumen.dgcsActualizadas ? (
            <Text style={styles.nota}>
              DGC nuevas: {resumen.dgcsNuevas} · actualizadas: {resumen.dgcsActualizadas}
            </Text>
          ) : null}

          {resumen.enlazadas.map((e) => (
            <View key={`${e.parcelaId}-${e.codigoDgc}`} style={styles.fila}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.texto}>
                {e.parcelaNombre} · DGC {e.codigoDgc}
                {cultivo(e.cultivo, e.variedad)}
              </Text>
            </View>
          ))}

          {resumen.sinParcela.length ? (
            <View style={styles.caja}>
              <Text style={styles.subtitulo}>Recintos sin parcela en Campolivo</Text>
              {resumen.sinParcela.map((s) => (
                <View key={s.codigoDgc} style={styles.fila}>
                  <MaterialCommunityIcons name="map-marker-question-outline" size={18} color={theme.colors.textMuted} />
                  <Text style={styles.texto}>
                    {recinto(s.referencia)} · DGC {s.codigoDgc}
                    {s.superficieHa !== null ? ` · ${s.superficieHa.toLocaleString('es-ES')} ha` : ''}
                    {cultivo(s.cultivo, s.variedad)}
                  </Text>
                </View>
              ))}
              {fincas.length > 1 ? (
                <View style={styles.chips}>
                  {fincas.map((f) => (
                    <Chip key={f.id} label={f.name} selected={fincaDestino === f.id} onPress={() => setFincaDestino(f.id)} />
                  ))}
                </View>
              ) : null}
              <Button
                title={`Crear ${resumen.sinParcela.length === 1 ? 'la parcela' : 'las parcelas'} con el dibujo de la Junta`}
                icon="vector-polygon"
                loading={cargando}
                disabled={!fincaDestino}
                onPress={() => fincaDestino && void traer(fincaDestino)}
              />
            </View>
          ) : null}

          {resumen.parcelasSinDgc.length ? (
            <Text style={styles.nota}>
              Parcelas sin recinto en la Junta: {resumen.parcelasSinDgc.map((p) => p.nombre).join(', ')}. Revisa su referencia
              SIGPAC.
            </Text>
          ) : null}

          {resumen.yaNoEstan.length ? (
            <Text style={styles.error}>
              Ya no están en la Junta: {resumen.yaNoEstan.map((d) => `recinto ${d.codigoDgc} (${d.parcelaNombre})`).join(', ')}. No
              se han borrado; revisa si siguen en uso.
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: theme.spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  titulo: { ...typography.bodyMedium, color: theme.colors.text },
  subtitulo: { ...typography.label, color: theme.colors.text },
  texto: { ...typography.body, color: theme.colors.text, flex: 1 },
  nota: { ...typography.body, fontSize: 13, color: theme.colors.textMuted },
  ok: { ...typography.body, color: theme.colors.primary },
  error: { ...typography.body, color: theme.colors.danger },
});
