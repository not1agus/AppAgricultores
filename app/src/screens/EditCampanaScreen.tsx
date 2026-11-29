import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { campanasService } from '@/services/campanas.service';
import { scheduleCampanaNotifications } from '@/services/notifications.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'EditCampana'>;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function EditCampanaScreen({ route, navigation }: Props): JSX.Element {
  const { campanaId } = route.params;

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    campanasService
      .getById(campanaId)
      .then((c) => {
        if (cancelled) return;
        setName(c.name);
        setStartDate(c.startDate);
        // endDate may be null for an open-ended campaign.
        setEndDate(c.endDate ?? '');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Error cargando campaña');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [campanaId]);

  function validationError(): string | null {
    if (name.trim().length === 0) return 'Pon un nombre a la campaña.';
    if (!ISO_RE.test(startDate)) return 'Fecha de inicio inválida (YYYY-MM-DD).';
    // endDate optional: an empty field means the campaign stays open.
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
      await campanasService.update(campanaId, {
        name: name.trim(),
        startDate,
        // Empty field -> null clears the end date (reopens the campaign).
        endDate: trimmedEnd.length > 0 ? trimmedEnd : null,
      });
      void scheduleCampanaNotifications(
        campanaId,
        name.trim(),
        startDate,
        trimmedEnd.length > 0 ? trimmedEnd : null,
      );
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la campaña',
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
        <FormHeader icon="calendar-edit" title="Editar campaña" />
        <FormSection icon="form-textbox" title="Datos de la campaña">
          <TextField
            label="Nombre"
            icon="calendar-range"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Cosecha 2025/26"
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
            placeholder="Vacío = campaña en curso"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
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
