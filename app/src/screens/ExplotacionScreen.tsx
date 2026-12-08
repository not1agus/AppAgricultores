import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { type Entorno, explotacionesService } from '@/services/explotaciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'Explotacion'>;

/**
 * Datos de la explotación que encabezan el cuaderno de la Junta. Si llega `fincaId`
 * al crearla, la finca queda enlazada con ella.
 */
export function ExplotacionScreen({ route, navigation }: Props): JSX.Element {
  const { explotacionId, fincaId } = route.params;

  const [nombre, setNombre] = useState('');
  const [entorno, setEntorno] = useState<Entorno>('produccion');
  const [caExplotacion, setCaExplotacion] = useState('01');
  const [idTitular, setIdTitular] = useState('');
  const [codigoRea, setCodigoRea] = useState('');
  const [codigoSiex, setCodigoSiex] = useState('');
  const [esDueno, setEsDueno] = useState(true);
  const [loading, setLoading] = useState(Boolean(explotacionId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!explotacionId) return;
    let cancelled = false;
    explotacionesService
      .getById(explotacionId)
      .then((e) => {
        if (cancelled) return;
        setNombre(e.nombre);
        setEntorno(e.entorno);
        setCaExplotacion(e.caExplotacion);
        setIdTitular(e.idTitular);
        setCodigoRea(e.codigoRea);
        setCodigoSiex(e.codigoSiex ?? '');
        setEsDueno(e.esDueno);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudo cargar la explotación');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [explotacionId]);

  function validar(): string | null {
    if (!nombre.trim()) return 'Pon un nombre a la explotación.';
    if (!/^\d{2}$/.test(caExplotacion.trim())) return 'La comunidad autónoma son dos cifras (Andalucía es 01).';
    if (!idTitular.trim()) return 'Falta el NIF del titular.';
    if (!/^ES\d{12}$/i.test(codigoRea.trim())) return 'El código REA es ES seguido de 12 cifras.';
    if (codigoSiex.trim() && codigoSiex.trim().length !== 14) return 'El código SIEX tiene 14 caracteres.';
    return null;
  }

  async function onSubmit(): Promise<void> {
    const problema = validar();
    if (problema) {
      setError(problema);
      return;
    }
    setSubmitting(true);
    setError(null);
    const datos = {
      nombre: nombre.trim(),
      caExplotacion: caExplotacion.trim(),
      idTitular: idTitular.trim(),
      codigoRea: codigoRea.trim(),
    };
    try {
      if (explotacionId) {
        await explotacionesService.update(explotacionId, { ...datos, codigoSiex: codigoSiex.trim() || null });
      } else {
        const creada = await explotacionesService.create({
          ...datos,
          entorno,
          ...(codigoSiex.trim() ? { codigoSiex: codigoSiex.trim() } : {}),
        });
        if (fincaId) await explotacionesService.vincularFinca(creada.id, fincaId);
      }
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la explotación');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader icon="file-certificate-outline" title={explotacionId ? 'Explotación' : 'Nueva explotación'} />
        <FormSection
          icon="card-account-details-outline"
          title="Datos del Registro (REA)"
          hint="Son los que aparecen en tu explotación del Registro de Explotaciones Agrarias. Encabezan el cuaderno que se envía a la Junta."
        >
          <TextField label="Nombre" icon="barn" value={nombre} onChangeText={setNombre} placeholder="Ej. Olivar de la familia" editable={esDueno} />
          <TextField
            label="NIF del titular"
            icon="card-account-details"
            value={idTitular}
            onChangeText={setIdTitular}
            autoCapitalize="characters"
            placeholder="12345678Z"
            editable={esDueno}
          />
          <TextField
            label="Código REA"
            icon="identifier"
            value={codigoRea}
            onChangeText={setCodigoRea}
            autoCapitalize="characters"
            placeholder="ES + 12 cifras"
            editable={esDueno}
          />
          <TextField
            label="Código SIEX (opcional)"
            icon="identifier"
            value={codigoSiex}
            onChangeText={setCodigoSiex}
            autoCapitalize="characters"
            placeholder="14 caracteres"
            editable={esDueno}
          />
          <TextField
            label="Comunidad autónoma (código)"
            icon="map-marker-outline"
            value={caExplotacion}
            onChangeText={setCaExplotacion}
            keyboardType="number-pad"
            placeholder="01"
            editable={esDueno}
          />
        </FormSection>
        {explotacionId ? null : (
          <FormSection
            icon="server-network"
            title="¿Explotación real o de pruebas?"
            hint="Las de pruebas son las del entorno de integración del FEGA. Nunca se mezclan con las reales."
          >
            <View style={styles.chips}>
              <Chip label="Real" icon="check-decagram-outline" selected={entorno === 'produccion'} onPress={() => setEntorno('produccion')} />
              <Chip label="Pruebas" icon="flask-outline" selected={entorno === 'integracion'} onPress={() => setEntorno('integracion')} />
            </View>
          </FormSection>
        )}
        {esDueno ? (
          <FormActions
            error={error}
            onCancel={() => navigation.goBack()}
            onSubmit={() => void onSubmit()}
            submitLabel="Guardar"
            submitIcon="content-save-outline"
            submitting={submitting}
          />
        ) : (
          <Text style={styles.aviso}>Solo el dueño de la explotación puede cambiar estos datos.</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  chips: { flexDirection: 'row', gap: theme.spacing.sm },
  aviso: { ...typography.body, color: theme.colors.textMuted, padding: theme.spacing.lg },
});
