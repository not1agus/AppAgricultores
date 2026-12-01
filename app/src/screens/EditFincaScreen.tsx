import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { fincasService } from '@/services/fincas.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'EditFinca'>;

export function EditFincaScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;

  const [name, setName] = useState('');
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

  async function onSubmit(): Promise<void> {
    if (name.trim().length === 0) {
      setError('Pon un nombre a la finca.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await fincasService.update(fincaId, { name: name.trim() });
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
});
