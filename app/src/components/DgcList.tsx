import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { type Dgc, parcelasService } from '@/services/parcelas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const CODIGO = /^-?\d{1,16}$/;

function describir(d: Dgc): string {
  const partes = [
    d.codigoDgc ? `Recinto ${d.codigoDgc}` : `Recinto nuevo ${d.codigoDgcAjena ?? ''}`,
    d.cultivo !== null ? `cultivo ${d.cultivo}${d.variedad !== null ? ` / variedad ${d.variedad}` : ''}` : null,
    d.superficieHa !== null ? `${d.superficieHa.toLocaleString('es-ES')} ha` : null,
  ];
  return partes.filter(Boolean).join(' · ');
}

/**
 * DGC (Declaraciones Gráficas de Cultivo del REA) de una parcela. Las actividades
 * del cuaderno de la Junta se anotan sobre ellas. Con `editable`, el dueño puede
 * añadir y quitar.
 */
export function DgcList({ parcelaId, editable = false }: { parcelaId: string; editable?: boolean }): JSX.Element {
  const [dgcs, setDgcs] = useState<Dgc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [anadiendo, setAnadiendo] = useState(false);
  const [codigoDgc, setCodigoDgc] = useState('');
  const [codigoCultivo, setCodigoCultivo] = useState('');
  const [cultivo, setCultivo] = useState('');
  const [variedad, setVariedad] = useState('');
  const [superficie, setSuperficie] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(() => {
    parcelasService
      .listDgcs(parcelaId)
      .then((d) => {
        setDgcs(d);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los recintos de la Junta'));
  }, [parcelaId]);

  useEffect(cargar, [cargar]);

  async function guardar(): Promise<void> {
    const sup = superficie.trim() ? Number(superficie.replace(',', '.')) : undefined;
    if (!CODIGO.test(codigoDgc.trim())) return setError('El código del recinto (DGC) son solo números (hasta 16 cifras).');
    if (codigoCultivo.trim() && !CODIGO.test(codigoCultivo.trim())) return setError('El código de cultivo son solo números.');
    if (sup !== undefined && !(sup > 0)) return setError('La superficie tiene que ser mayor que 0.');
    setGuardando(true);
    try {
      await parcelasService.createDgc(parcelaId, {
        codigoDgc: codigoDgc.trim(),
        ...(codigoCultivo.trim() ? { codigoCultivo: codigoCultivo.trim() } : {}),
        ...(cultivo.trim() ? { cultivo: Number(cultivo) } : {}),
        ...(variedad.trim() ? { variedad: Number(variedad) } : {}),
        ...(sup !== undefined ? { superficieHa: sup } : {}),
      });
      setCodigoDgc('');
      setCodigoCultivo('');
      setCultivo('');
      setVariedad('');
      setSuperficie('');
      setAnadiendo(false);
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el recinto');
    } finally {
      setGuardando(false);
    }
  }

  async function quitar(d: Dgc): Promise<void> {
    try {
      await parcelasService.removeDgc(parcelaId, d.id);
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo quitar el recinto');
    }
  }

  if (dgcs === null && !error) return <ActivityIndicator color={theme.colors.primary} />;

  return (
    <View>
      {dgcs && dgcs.length === 0 ? (
        <Text style={styles.vacio}>
          Sin DGC. Sin ellas no se pueden enviar las anotaciones de esta parcela a la Junta.
        </Text>
      ) : null}
      {(dgcs ?? []).map((d) => (
        <View key={d.id} style={styles.fila}>
          <MaterialCommunityIcons name="vector-square" size={18} color={theme.colors.primary} />
          <Text style={styles.texto}>{describir(d)}</Text>
          {editable ? (
            <Pressable accessibilityLabel="Quitar recinto" onPress={() => void quitar(d)} hitSlop={8}>
              <MaterialCommunityIcons name="close" size={18} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {editable && anadiendo ? (
        <View style={styles.form}>
          <TextField label="Código DGC" icon="pound" value={codigoDgc} onChangeText={setCodigoDgc} keyboardType="numbers-and-punctuation" placeholder="Ej. 464351" />
          <TextField label="Código de cultivo del recinto (opcional)" icon="pound" value={codigoCultivo} onChangeText={setCodigoCultivo} keyboardType="numbers-and-punctuation" />
          <TextField label="Producto SIEX (opcional)" icon="sprout" value={cultivo} onChangeText={setCultivo} keyboardType="number-pad" placeholder="Ej. 72" />
          <TextField label="Variedad (opcional)" icon="sprout-outline" value={variedad} onChangeText={setVariedad} keyboardType="number-pad" />
          <TextField label="Superficie en ha (opcional)" icon="ruler-square" value={superficie} onChangeText={setSuperficie} keyboardType="decimal-pad" />
          <Button title="Guardar recinto" icon="content-save-outline" onPress={() => void guardar()} loading={guardando} />
        </View>
      ) : null}
      {editable && !anadiendo ? (
        <Button title="Añadir recinto" icon="plus" variant="secondary" onPress={() => setAnadiendo(true)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  texto: { ...typography.body, color: theme.colors.text, flex: 1 },
  vacio: { ...typography.body, color: theme.colors.textMuted, marginBottom: theme.spacing.sm },
  error: { ...typography.body, color: theme.colors.danger, marginVertical: theme.spacing.sm },
  form: { marginTop: theme.spacing.sm },
});
