import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { GeoJsonPolygon, parcelasService } from '@/services/parcelas.service';
import {
  buildSigpacReference,
  SigpacForm,
  SigpacReference,
  sigpacService,
} from '@/services/sigpac.service';
import { theme } from '@/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'EditParcela'>;

const SIGPAC_FIELDS: Array<[keyof SigpacForm, string]> = [
  ['provincia', 'Provincia'],
  ['municipio', 'Municipio'],
  ['agregado', 'Agregado'],
  ['zona', 'Zona'],
  ['poligono', 'Polígono'],
  ['parcela', 'Parcela'],
  ['recinto', 'Recinto'],
];

function refToForm(ref: SigpacReference | null): SigpacForm {
  return {
    provincia: ref?.provincia ?? '',
    municipio: ref?.municipio ?? '',
    agregado: ref?.agregado ?? '',
    zona: ref?.zona ?? '',
    poligono: ref?.poligono ?? '',
    parcela: ref?.parcela ?? '',
    recinto: ref?.recinto ?? '',
  };
}

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

/** Vacío o solo cifras (hasta 16), como valida el backend. */
const REA_CODE_RE = /^[0-9]{0,16}$/;

export function EditParcelaScreen({ route, navigation }: Props): JSX.Element {
  const { parcelaId } = route.params;

  const [name, setName] = useState('');
  const [areaHa, setAreaHa] = useState('');
  // SIGPAC parts already stored are read-only (changing them would point at
  // another recinto); missing parts — or the whole reference — can be added,
  // and are verified against the official SIGPAC service before saving.
  const [sigpacRef, setSigpacRef] = useState<SigpacReference | null>(null);
  const [hasGeometry, setHasGeometry] = useState(false);
  const [codigoDgc, setCodigoDgc] = useState('');
  const [codigoCultivoRea, setCodigoCultivoRea] = useState('');
  const [sigpacForm, setSigpacForm] = useState<SigpacForm>(refToForm(null));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    parcelasService
      .getById(parcelaId)
      .then((p) => {
        if (cancelled) return;
        setName(p.name);
        setAreaHa(p.areaHa !== null ? String(p.areaHa) : '');
        setSigpacRef(p.sigpacRef);
        setHasGeometry(p.geometry !== null);
        setCodigoDgc(p.codigoDgc ?? '');
        setCodigoCultivoRea(p.codigoCultivoRea ?? '');
        setSigpacForm(refToForm(p.sigpacRef));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Error cargando parcela');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parcelaId]);

  function validationError(): string | null {
    if (name.trim().length === 0) return 'Pon un nombre a la parcela.';
    if (areaHa.trim().length > 0) {
      const n = parseEsNumber(areaHa);
      if (n === null || n <= 0) return 'Superficie inválida (hectáreas > 0).';
    }
    if (!REA_CODE_RE.test(codigoDgc.trim()))
      return 'Código DGC inválido: solo números, hasta 16 cifras.';
    if (!REA_CODE_RE.test(codigoCultivoRea.trim()))
      return 'Código de cultivo inválido: solo números, hasta 16 cifras.';
    return null;
  }

  function sigpacEdited(): boolean {
    const stored = refToForm(sigpacRef);
    return SIGPAC_FIELDS.some(([k]) => sigpacForm[k].trim() !== stored[k]);
  }

  /** Verifica la referencia en SIGPAC; devuelve error o el patch a guardar. */
  async function verifiedSigpacPatch(): Promise<
    string | { sigpacRef: SigpacReference; geometry?: GeoJsonPolygon }
  > {
    const refOrErr = buildSigpacReference(sigpacForm);
    if (typeof refOrErr === 'string') return refOrErr;
    if (!refOrErr.recinto) return 'Indica el recinto SIGPAC (lo exige el Cuaderno Digital).';
    try {
      const result = await sigpacService.lookup(refOrErr);
      return {
        sigpacRef: result.reference,
        ...(hasGeometry ? {} : { geometry: result.geometry }),
      };
    } catch (err) {
      return `No se ha encontrado esa referencia en SIGPAC: ${
        err instanceof Error ? err.message : 'error de consulta'
      }`;
    }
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
      // Empty areaHa explicitly clears it (PATCH accepts null).
      const area = areaHa.trim().length > 0 ? parseEsNumber(areaHa) : null;
      let sigpacPatch = {};
      if (sigpacEdited()) {
        const patchOrErr = await verifiedSigpacPatch();
        if (typeof patchOrErr === 'string') {
          setError(patchOrErr);
          return;
        }
        sigpacPatch = patchOrErr;
      }
      await parcelasService.update(parcelaId, {
        name: name.trim(),
        areaHa: area,
        // Vacío borra el código (PATCH acepta null).
        codigoDgc: codigoDgc.trim() || null,
        codigoCultivoRea: codigoCultivoRea.trim() || null,
        ...sigpacPatch,
      });
      navigation.goBack();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la parcela',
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

  function sigpacCell(key: keyof SigpacForm, label: string): JSX.Element {
    const stored = sigpacRef ? refToForm(sigpacRef)[key] : '';
    return (
      <View key={key} style={styles.refCell}>
        <TextField
          label={stored ? label : `${label} · falta`}
          icon={stored ? 'lock-outline' : undefined}
          value={sigpacForm[key]}
          onChangeText={(v) => setSigpacForm((f) => ({ ...f, [key]: v }))}
          editable={!stored}
          keyboardType="number-pad"
          style={stored ? styles.locked : undefined}
        />
      </View>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader icon="map-marker-radius" title="Editar parcela" />

        <FormSection icon="form-textbox" title="Datos de la parcela">
          <TextField
            label="Nombre"
            icon="map-marker-radius"
            value={name}
            onChangeText={setName}
            placeholder="Ej. Olivar norte"
          />
          <TextField
            label="Superficie (ha), opcional"
            icon="ruler-square"
            value={areaHa}
            onChangeText={setAreaHa}
            placeholder="Ej. 3,25"
            keyboardType="decimal-pad"
          />
        </FormSection>

        <FormSection
          icon="bank-outline"
          title="Registro de explotaciones (REA)"
          hint="Para enviar tratamientos al Cuaderno Digital por internet. Los ves en SGA CEX o en REAFA, en los datos del recinto."
        >
          <TextField
            label="Código DGC (REA), opcional"
            icon="pound"
            value={codigoDgc}
            onChangeText={setCodigoDgc}
            placeholder="Ej. 464351"
            keyboardType="number-pad"
            maxLength={16}
          />
          <TextField
            label="Código de cultivo (REA), opcional"
            icon="sprout"
            value={codigoCultivoRea}
            onChangeText={setCodigoCultivoRea}
            placeholder="Ej. 10"
            keyboardType="number-pad"
            maxLength={16}
          />
        </FormSection>

        <FormSection
          icon="identifier"
          title="Referencia SIGPAC"
          hint={
            sigpacRef
              ? 'Los datos que ya tiene no se pueden cambiar (candado). Completa los que faltan; se comprueban en SIGPAC al guardar.'
              : 'Esta parcela no tiene referencia SIGPAC (la exige el Cuaderno Digital). Añádela; se comprueba en SIGPAC al guardar.'
          }
        >
          <View style={styles.refRow}>
            {sigpacCell('provincia', 'Prov.')}
            {sigpacCell('municipio', 'Munic.')}
          </View>
          <View style={styles.refRow}>
            {sigpacCell('agregado', 'Agregado')}
            {sigpacCell('zona', 'Zona')}
          </View>
          <View style={styles.refRow}>
            {sigpacCell('poligono', 'Polígono')}
            {sigpacCell('parcela', 'Parcela')}
            {sigpacCell('recinto', 'Recinto')}
          </View>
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
  refRow: { flexDirection: 'row', gap: theme.spacing.sm },
  refCell: { flex: 1, minWidth: 0 },
  locked: { color: theme.colors.textMuted },
});
