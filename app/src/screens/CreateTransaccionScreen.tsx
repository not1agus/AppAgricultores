import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { Screen } from '@/components/Screen';
import { TransaccionFields, TransaccionFieldsValue } from '@/components/TransaccionFields';
import type { MainStackParamList } from '@/navigation/types';
import { OfflineQueuedError } from '@/services/mutationQueue.service';
import {
  TransaccionKind,
  transaccionesService,
} from '@/services/transacciones.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'CreateTransaccion'>;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayIso(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function CreateTransaccionScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { campanaId } = route.params;

  const [kind, setKind] = useState<TransaccionKind>('gasto');
  const [category, setCategory] = useState('');
  const [occurredAt, setOccurredAt] = useState(todayIso());
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onFieldsChange(p: Partial<TransaccionFieldsValue>): void {
    if (p.kind !== undefined) setKind(p.kind);
    if (p.category !== undefined) setCategory(p.category);
    if (p.occurredAt !== undefined) setOccurredAt(p.occurredAt);
    if (p.amountStr !== undefined) setAmountStr(p.amountStr);
    if (p.description !== undefined) setDescription(p.description);
  }

  function validate(): string | null {
    if (category.trim().length === 0) return 'Indica una categoría.';
    if (!ISO_RE.test(occurredAt))
      return 'Fecha en formato AAAA-MM-DD (p. ej. 2026-04-22).';
    const amount = parseEsNumber(amountStr);
    if (amount === null) return 'Importe inválido.';
    if (amount < 0) return 'El importe no puede ser negativo.';
    return null;
  }

  async function handleSave(): Promise<void> {
    if (saving) return;
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const amount = parseEsNumber(amountStr) ?? 0;
      const trimmedDesc = description.trim();
      await transaccionesService.create({
        campanaId,
        kind,
        category: category.trim(),
        occurredAt,
        amountEur: amount,
        ...(trimmedDesc.length > 0 ? { description: trimmedDesc } : {}),
      });
      navigation.goBack();
    } catch (err) {
      if (err instanceof OfflineQueuedError) {
        Alert.alert(
          'Guardado para sincronizar',
          'Sin conexión. La transacción se enviará cuando vuelva internet.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo guardar.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="cash-plus"
          title="Nuevo movimiento"
          subtitle="Un ingreso o un gasto de esta campaña."
        />
        <TransaccionFields
          value={{ kind, category, occurredAt, amountStr, description }}
          onChange={onFieldsChange}
        />
        <FormActions
          error={error}
          onCancel={() => navigation.goBack()}
          onSubmit={() => void handleSave()}
          submitLabel="Guardar"
          submitIcon="content-save-outline"
          submitting={saving}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
});
