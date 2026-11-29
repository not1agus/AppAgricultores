import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TransaccionFields, TransaccionFieldsValue } from '@/components/TransaccionFields';
import type { MainStackParamList } from '@/navigation/types';
import { OfflineQueuedError } from '@/services/mutationQueue.service';
import {
  Transaccion,
  TransaccionKind,
  transaccionesService,
} from '@/services/transacciones.service';
import { theme } from '@/theme';
import { confirmDestructive } from '@/utils/confirm';

type Props = NativeStackScreenProps<MainStackParamList, 'EditTransaccion'>;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function formatEsNumber(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

export function EditTransaccionScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { transaccionId } = route.params;

  const [original, setOriginal] = useState<Transaccion | null>(null);
  const [kind, setKind] = useState<TransaccionKind>('gasto');
  const [category, setCategory] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const t = await transaccionesService.getById(transaccionId);
        if (cancelled) return;
        setOriginal(t);
        setKind(t.kind);
        setCategory(t.category);
        setOccurredAt(t.occurredAt);
        setAmountStr(formatEsNumber(t.amountEur));
        setDescription(t.description ?? '');
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Error cargando movimiento.',
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [transaccionId]);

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
    if (saving || !original) return;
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
      // Send `null` to clear an existing description, omit if empty stayed
      // empty (no-op patch). Mirrors the backend's nullable patch shape.
      const descriptionPatch: string | null | undefined =
        trimmedDesc.length === 0
          ? original.description === null
            ? undefined
            : null
          : trimmedDesc;
      await transaccionesService.update(transaccionId, {
        kind,
        category: category.trim(),
        occurredAt,
        amountEur: amount,
        ...(descriptionPatch !== undefined
          ? { description: descriptionPatch }
          : {}),
      });
      navigation.goBack();
    } catch (err) {
      if (err instanceof OfflineQueuedError) {
        Alert.alert(
          'Guardado para sincronizar',
          'Sin conexión. Los cambios se enviarán cuando vuelva internet.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo guardar.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (deleting) return;
    const ok = await confirmDestructive({
      title: 'Eliminar movimiento',
      message:
        '¿Seguro que quieres eliminar este movimiento? Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
    });
    if (ok) void doDelete();
  }

  async function doDelete(): Promise<void> {
    setDeleting(true);
    setError(null);
    try {
      await transaccionesService.remove(transaccionId);
      navigation.goBack();
    } catch (err) {
      if (err instanceof OfflineQueuedError) {
        Alert.alert(
          'Eliminación pendiente',
          'Sin conexión. La eliminación se aplicará cuando vuelva internet.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo eliminar.');
        setDeleting(false);
      }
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

  if (!original) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.error}>{error ?? 'Movimiento no encontrado.'}</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader icon="cash-edit" title="Editar movimiento" />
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
          submitDisabled={deleting}
        />
        <PillButton
          icon="trash-can-outline"
          label="Eliminar movimiento"
          variant="danger"
          onPress={() => void confirmDelete()}
          loading={deleting}
          disabled={saving}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  error: { color: theme.colors.danger, textAlign: 'center' },
});
