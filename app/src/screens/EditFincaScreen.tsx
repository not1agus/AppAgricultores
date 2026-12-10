import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { type Explotacion, explotacionesService } from '@/services/explotaciones.service';
import { fincasService } from '@/services/fincas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'EditFinca'>;

export function EditFincaScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;

  const [name, setName] = useState('');
  const [explotacionId, setExplotacionId] = useState<string | null>(null);
  const [explotacionGuardada, setExplotacionGuardada] = useState<string | null>(null);
  const [explotaciones, setExplotaciones] = useState<Explotacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fincasService
      .getById(fincaId)
      .then((f) => {
        if (cancelled) return;
        setName(f.name);
        setExplotacionId(f.explotacionId);
        setExplotacionGuardada(f.explotacionId);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Error cargando finca');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fincaId]);

  // Se recarga al volver de crear una explotación (que ya deja la finca enlazada).
  useEffect(() => {
    const cargar = () => {
      explotacionesService
        .list()
        .then(setExplotaciones)
        .catch(() => setExplotaciones([]));
      fincasService
        .getById(fincaId)
        .then((f) => {
          setExplotacionId(f.explotacionId);
          setExplotacionGuardada(f.explotacionId);
        })
        .catch(() => undefined);
    };
    cargar();
    return navigation.addListener('focus', cargar);
  }, [fincaId, navigation]);

  async function onSubmit(): Promise<void> {
    if (name.trim().length === 0) {
      setError('Pon un nombre a la finca.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await fincasService.update(fincaId, { name: name.trim() });
      if (explotacionId && explotacionId !== explotacionGuardada) {
        await explotacionesService.vincularFinca(explotacionId, fincaId);
      }
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la finca',
      );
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
        <FormHeader icon="home-edit-outline" title="Editar finca" />
        <FormSection icon="form-textbox" title="Datos de la finca">
          <TextField
            label="Nombre"
            icon="barn"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Finca El Olivar"
          />
        </FormSection>
        <FormSection
          icon="file-certificate-outline"
          title="Cuaderno de la Junta"
          hint="La explotación del Registro (REA) a la que pertenece esta finca. Sin ella, sus anotaciones no se pueden enviar a la Junta."
        >
          {explotaciones.filter((e) => e.esDueno).length > 0 ? (
            <View style={styles.chips}>
              {explotaciones
                .filter((e) => e.esDueno)
                .map((e) => (
                  <Chip
                    key={e.id}
                    label={e.entorno === 'integracion' ? `${e.nombre} (pruebas)` : e.nombre}
                    icon="barn"
                    selected={explotacionId === e.id}
                    onPress={() => setExplotacionId(e.id)}
                  />
                ))}
            </View>
          ) : (
            <Text style={styles.hint}>Todavía no tienes ninguna explotación.</Text>
          )}
          {explotacionId ? (
            <Button
              title="Abrir explotación"
              icon="open-in-app"
              variant="secondary"
              onPress={() => navigation.navigate('Explotacion', { explotacionId })}
            />
          ) : null}
          <Button
            title="Nueva explotación"
            icon="plus"
            variant="secondary"
            onPress={() => navigation.navigate('Explotacion', { fincaId })}
          />
        </FormSection>
        <FormActions
          error={error}
          onCancel={() => navigation.goBack()}
          onSubmit={() => void onSubmit()}
          submitLabel="Guardar"
          submitIcon="content-save-outline"
          submitting={submitting}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  hint: { ...typography.body, color: theme.colors.textMuted, marginBottom: theme.spacing.md },
});
