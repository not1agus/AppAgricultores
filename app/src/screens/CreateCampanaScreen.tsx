import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { campanasService } from '@/services/campanas.service';
import { scheduleCampanaNotifications } from '@/services/notifications.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'CreateCampana'>;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function CreateCampanaScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validationError(): string | null {
    if (name.trim().length === 0) return 'Pon un nombre a la campaña.';
    if (!ISO_RE.test(startDate)) return 'Fecha de inicio inválida (YYYY-MM-DD).';
    // endDate is optional — a campaign is usually created when it starts.
    // Only validate it when the user actually typed something.
    if (endDate.trim().length > 0) {
      if (!ISO_RE.test(endDate)) return 'Fecha de fin inválida (YYYY-MM-DD).';
      if (endDate < startDate)
        return 'La fecha de fin debe ser igual o posterior al inicio.';
    }
    return null;
  }

  async function onSubmit(): Promise<void> {
    const v = validationError();
    if (v) {
      setError(v);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const trimmedEnd = endDate.trim();
      const created = await campanasService.create({
        fincaId,
        name: name.trim(),
        startDate,
        ...(trimmedEnd.length > 0 ? { endDate: trimmedEnd } : {}),
      });
      void scheduleCampanaNotifications(
        created.id,
        created.name,
        created.startDate,
        created.endDate ?? null,
      );
      navigation.replace('CampanaDetail', {
        campanaId: created.id,
        campanaName: created.name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la campaña');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="calendar-plus"
          title="Nueva campaña"
          subtitle="Un periodo de cosecha para llevar ingresos, gastos y rentabilidad."
        />
        <FormSection icon="form-textbox" title="Datos de la campaña">
          <TextField
            label="Nombre"
            icon="calendar-range"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Cosecha 2025/26"
            autoFocus
          />
        </FormSection>
        <FormSection
          icon="calendar-clock"
          title="Fechas"
          hint="Puedes dejar la fecha de fin vacía y rellenarla cuando termine la campaña."
        >
          <TextField
            label="Inicio (AAAA-MM-DD)"
            icon="calendar-start"
            value={startDate}
            onChangeText={setStartDate}
            placeholder="2025-10-01"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
          <TextField
            label="Fin (AAAA-MM-DD), opcional"
            icon="calendar-end"
            value={endDate}
            onChangeText={setEndDate}
            placeholder="Déjalo vacío si aún no lo sabes"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
        </FormSection>
        <FormActions
          error={error}
          onCancel={() => navigation.goBack()}
          onSubmit={() => void onSubmit()}
          submitLabel="Crear"
          submitIcon="plus"
          submitting={submitting}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
});
