import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { fincasService } from '@/services/fincas.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'CreateFinca'>;

export function CreateFincaScreen({ navigation }: Props): JSX.Element {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(): Promise<void> {
    if (name.trim().length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await fincasService.create(name.trim());
      navigation.replace('FincaDetail', {
        fincaId: created.id,
        fincaName: created.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la finca');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="barn"
          title="Nueva finca"
          subtitle="Después podrás añadir sus parcelas, campañas y trabajadores."
        />
        <FormSection icon="form-textbox" title="Datos de la finca">
          <TextField
            label="Nombre"
            icon="barn"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Olivar Los Encinares"
            autoFocus
          />
        </FormSection>
        <FormActions
          error={error}
          onCancel={() => navigation.goBack()}
          onSubmit={() => void onSubmit()}
          submitLabel="Crear"
          submitIcon="plus"
          submitting={submitting}
          submitDisabled={name.trim().length === 0}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
});
