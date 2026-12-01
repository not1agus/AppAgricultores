import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { IconCircle, IconName } from '@/components/IconCircle';
import { InfoRow } from '@/components/InfoRow';
import { ParcelaMap } from '@/components/ParcelaMap';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { parcelasService } from '@/services/parcelas.service';
import {
  buildSigpacReference,
  EMPTY_SIGPAC_FORM,
  SigpacForm,
  SigpacParcelResult,
  SigpacReference,
  sigpacService,
} from '@/services/sigpac.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'CreateParcela'>;
type Mode = 'sigpac' | 'manual';

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function refLabel(ref: SigpacReference): string {
  const tail = ref.recinto ? `:${ref.recinto}` : '';
  return `${ref.provincia}:${ref.municipio}:${ref.poligono}:${ref.parcela}${tail}`;
}

export function CreateParcelaScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { fincaId } = route.params;

  const [mode, setMode] = useState<Mode>('sigpac');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  // SIGPAC mode state
  const [sigpacForm, setSigpacForm] = useState<SigpacForm>(EMPTY_SIGPAC_FORM);
  const [lookingUp, setLookingUp] = useState(false);
  const [sigpacResult, setSigpacResult] = useState<SigpacParcelResult | null>(
    null,
  );

  // Manual mode state
  const [manualAreaHa, setManualAreaHa] = useState('');

  const [submitting, setSubmitting] = useState(false);

  function setSigpacField(key: keyof SigpacForm, v: string): void {
    setSigpacForm((prev) => ({ ...prev, [key]: v }));
    setSigpacResult(null);
    setError(null);
  }

  async function onLookup(): Promise<void> {
    const refOrErr = buildSigpacReference(sigpacForm);
    if (typeof refOrErr === 'string') {
      setError(refOrErr);
      return;
    }
    setLookingUp(true);
    setError(null);
    try {
      const result = await sigpacService.lookup(refOrErr);
      setSigpacResult(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar SIGPAC. Revisa la referencia.',
      );
    } finally {
      setLookingUp(false);
    }
  }

  async function onSubmit(): Promise<void> {
    if (name.trim().length === 0) {
      setError('Pon un nombre a la parcela.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      let created;
      if (mode === 'sigpac') {
        const refOrErr = buildSigpacReference(sigpacForm);
        if (typeof refOrErr === 'string') {
          setError(refOrErr);
          setSubmitting(false);
          return;
        }
        // Backend's POST /parcelas/from-sigpac re-resolves the reference and
        // persists area + geometry server-side, so we don't have to send the
        // lookup result back. Cleaner and one less surface for tampering.
        created = await parcelasService.createFromSigpac({
          fincaId,
          name: name.trim(),
          reference: refOrErr,
        });
      } else {
        const area = manualAreaHa.trim().length > 0
          ? parseEsNumber(manualAreaHa)
          : null;
        if (manualAreaHa.trim().length > 0 && (area === null || area <= 0)) {
          setError('Superficie inválida.');
          setSubmitting(false);
          return;
        }
        created = await parcelasService.create({
          fincaId,
          name: name.trim(),
          ...(area !== null ? { areaHa: area } : {}),
        });
      }
      // Pop back to the parcelas list (which reloads on focus).
      navigation.goBack();
      // Hint for telemetry/debug — Expo strips console.log in prod builds
      // unless configured otherwise.
      console.log('Parcela creada', created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la parcela',
      );
      setSubmitting(false);
    }
  }

  function sigpacField(key: keyof SigpacForm, label: string, maxLength: number): JSX.Element {
    return (
      <View style={styles.refCell}>
        <TextField
          label={label}
          value={sigpacForm[key]}
          onChangeText={(v) => setSigpacField(key, v)}
          keyboardType="number-pad"
          maxLength={maxLength}
        />
      </View>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="map-marker-plus-outline"
          title="Nueva parcela"
          subtitle="Desde su referencia SIGPAC (recomendado) o a mano."
        />

        <View style={styles.modeRow}>
          <ModeOption
            icon="map-search-outline"
            label="Desde SIGPAC"
            selected={mode === 'sigpac'}
            onPress={() => {
              setMode('sigpac');
              setError(null);
            }}
          />
          <ModeOption
            icon="pencil-outline"
            label="Manual"
            selected={mode === 'manual'}
            onPress={() => {
              setMode('manual');
              setError(null);
            }}
          />
        </View>

        <FormSection icon="form-textbox" title="Datos de la parcela">
          <TextField
            label="Nombre"
            icon="map-marker-radius"
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="Ej. Olivar de la Loma"
            autoFocus
          />
          {mode === 'manual' ? (
            <TextField
              label="Superficie (ha), opcional"
              icon="ruler-square"
              value={manualAreaHa}
              onChangeText={setManualAreaHa}
              keyboardType="decimal-pad"
              placeholder="Ej. 4,2"
            />
          ) : null}
        </FormSection>

        {mode === 'sigpac' ? (
          <FormSection
            icon="identifier"
            title="Referencia SIGPAC"
            hint="Sin ceros sobrantes. Agregado y Zona suelen ser 0. Recinto es opcional; si lo omites se usan todos los recintos de la parcela."
          >
            <View style={styles.refRow}>
              {sigpacField('provincia', 'Prov.', 2)}
              {sigpacField('municipio', 'Munic.', 3)}
              {sigpacField('agregado', 'Agr.', 3)}
              {sigpacField('zona', 'Zona', 3)}
            </View>
            <View style={styles.refRow}>
              {sigpacField('poligono', 'Polígono', 5)}
              {sigpacField('parcela', 'Parcela', 5)}
              {sigpacField('recinto', 'Recinto', 5)}
            </View>
            <Button
              title="Consultar SIGPAC"
              icon="map-search-outline"
              variant="ghost"
              onPress={() => void onLookup()}
              loading={lookingUp}
              disabled={lookingUp}
              style={styles.lookup}
            />
          </FormSection>
        ) : (
          <View style={styles.manualNote}>
            <IconCircle name="information-outline" tone="neutral" size={32} />
            <Text style={styles.manualNoteText}>
              Sin referencia SIGPAC la parcela no se podrá exportar al Cuaderno
              Digital hasta que la añadas desde «Editar parcela».
            </Text>
          </View>
        )}

        {mode === 'sigpac' && sigpacResult ? (
          <FormSection icon="check-decagram-outline" title="Parcela encontrada">
            <InfoRow icon="identifier" label="Referencia" value={refLabel(sigpacResult.reference)} />
            <InfoRow
              icon="ruler-square"
              label="Superficie"
              value={
                sigpacResult.areaHa !== null
                  ? `${sigpacResult.areaHa.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`
                  : '—'
              }
            />
            <View style={styles.map}>
              <ParcelaMap shapes={[{ geometry: sigpacResult.geometry, label: '' }]} />
            </View>
          </FormSection>
        ) : mode === 'sigpac' && !lookingUp ? (
          <Text style={styles.help}>
            Pulsa «Consultar SIGPAC» para previsualizar la parcela antes de guardarla.
          </Text>
        ) : null}

        <FormActions
          error={error}
          onCancel={() => navigation.goBack()}
          onSubmit={() => void onSubmit()}
          submitLabel="Crear"
          submitIcon="plus"
          submitting={submitting}
          submitDisabled={submitting}
        />
      </ScrollView>
    </Screen>
  );
}

function ModeOption({
  icon,
  label,
  selected,
  onPress,
}: {
  icon: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  const fg = selected ? theme.colors.primaryText : theme.colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.modeOption, selected && styles.modeOptionSelected]}
    >
      <Icon name={icon} size={20} color={fg} />
      <Text style={[styles.modeLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  modeRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  modeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
  },
  modeOptionSelected: { backgroundColor: theme.colors.primary },
  modeLabel: {
    ...typography.headline,
    fontSize: 15,
  },
  refRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  refCell: { flex: 1, minWidth: 0 },
  lookup: { marginBottom: theme.spacing.md },
  manualNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  manualNoteText: {
    ...typography.body,
    flex: 1,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  map: {
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  help: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
});
