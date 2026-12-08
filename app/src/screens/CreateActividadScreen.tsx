import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ActividadMainFields } from '@/components/ActividadMainFields';
import { Button } from '@/components/Button';
import {
  EMPTY_FITOSANITARIO_DRAFT,
  FitosanitarioDraft,
  FitosanitarioFields,
  parseFitosanitarioDraft,
} from '@/components/FitosanitarioFields';
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { IconCircle } from '@/components/IconCircle';
import { PhotoPickerSection } from '@/components/PhotoPickerSection';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { ActividadDgc, ActividadType, TIPOS_SIN_DGC, actividadesService } from '@/services/actividades.service';
import { DgcSelector } from '@/components/cue/DgcSelector';
import { TratamFitoFields } from '@/components/cue/secciones/TratamFitoFields';
import { type CatalogoConVersion, catalogosService } from '@/services/catalogos.service';
import { CATALOGOS_TRATAMIENTO, type TratamFitoDatos } from '@/services/cue.service';
import { FormSection } from '@/components/FormSection';
import { Campana, campanasService } from '@/services/campanas.service';
import { OfflineQueuedError } from '@/services/mutationQueue.service';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import {
  scheduleDeadlineNotification,
  scheduleRegistroReminder,
} from '@/services/notifications.service';
import { uploadActividadImage } from '@/services/storage.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'CreateActividad'>;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PHOTOS = 10;

async function pickFromCamera(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Permiso de cámara denegado');
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

async function pickFromLibrary(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Permiso de galería denegado');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
    // iOS: que la galería entregue JPEG y no el HEIC original del iPhone,
    // que la web y Android no saben pintar. Ver TicketScanScreen.
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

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

export function CreateActividadScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { fincaId, parcelaId: preselectedParcelaId } = route.params;

  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [parcelaId, setParcelaId] = useState<string | null>(null);
  // Campaña tag is optional — null means "not tagged to any campaign".
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [campanaId, setCampanaId] = useState<string | null>(null);
  const [dgcs, setDgcs] = useState<ActividadDgc[]>([]);
  // Datos del cuaderno de la Junta (sección TratamFito).
  const [datosCue, setDatosCue] = useState<TratamFitoDatos>({});
  const [estadoFenologico, setEstadoFenologico] = useState<number | null>(null);
  const [catalogos, setCatalogos] = useState<Record<string, CatalogoConVersion['items']>>({});
  const [cargandoCatalogos, setCargandoCatalogos] = useState(false);

  const [type, setType] = useState<ActividadType>('tratamiento_fitosanitario');

  useEffect(() => {
    if (type !== 'tratamiento_fitosanitario' || Object.keys(catalogos).length > 0) return;
    setCargandoCatalogos(true);
    catalogosService
      .getCatalogos(CATALOGOS_TRATAMIENTO)
      .then((r) => setCatalogos(Object.fromEntries(Object.entries(r.catalogos).map(([k, v]) => [k, v.items]))))
      .catch(() => undefined)
      .finally(() => setCargandoCatalogos(false));
  }, [type, catalogos]);
  const [performedAt, setPerformedAt] = useState(todayIso());
  const [description, setDescription] = useState('');
  const [costEur, setCostEur] = useState('');
  const [localPhotos, setLocalPhotos] = useState<string[]>([]);
  const [loadingParcelas, setLoadingParcelas] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The fitosanitario draft is preserved while the user toggles `type` so they
  // don't lose typed data if they accidentally tap a different chip and come
  // back. It's only submitted when type === 'tratamiento_fitosanitario'.
  const [fitoDraft, setFitoDraft] = useState<FitosanitarioDraft>(
    EMPTY_FITOSANITARIO_DRAFT,
  );
  const [prefillNote, setPrefillNote] = useState<string | null>(null);
  // What we copied from the parcela's previous treatment, so switching parcela
  // removes it again unless the user has edited it meanwhile.
  const prefilledRef = useRef<{ especie: string; variedad: string } | null>(null);
  const draftRef = useRef(fitoDraft);
  draftRef.current = fitoDraft;

  useEffect(() => {
    if (!parcelaId) return;
    let cancelled = false;

    const prev = prefilledRef.current;
    prefilledRef.current = null;
    setPrefillNote(null);
    if (prev) {
      setFitoDraft((d) => ({
        ...d,
        cultivoEspecie: d.cultivoEspecie === prev.especie ? '' : d.cultivoEspecie,
        cultivoVariedad: d.cultivoVariedad === prev.variedad ? '' : d.cultivoVariedad,
      }));
    }

    void actividadesService
      .list({ parcelaId, type: 'tratamiento_fitosanitario' })
      .then((list) => {
        if (cancelled) return;
        const last = list.find(
          (a) => a.fitosanitario?.cultivoEspecie || a.fitosanitario?.cultivoVariedad,
        );
        if (!last?.fitosanitario) return;
        const current = draftRef.current;
        if (current.cultivoEspecie.trim() || current.cultivoVariedad.trim()) return;
        const especie = last.fitosanitario.cultivoEspecie ?? '';
        const variedad = last.fitosanitario.cultivoVariedad ?? '';
        prefilledRef.current = { especie, variedad };
        setFitoDraft((d) => ({ ...d, cultivoEspecie: especie, cultivoVariedad: variedad }));
        setPrefillNote(
          `Cultivo y variedad copiados de tu tratamiento del ${last.performedAt} en esta parcela. Revísalos.`,
        );
      })
      .catch(() => {
        /* silent: prefill is a convenience, the fields stay empty */
      });
    return () => {
      cancelled = true;
    };
  }, [parcelaId]);

  useEffect(() => {
    let cancelled = false;
    void parcelasService
      .listByFinca(fincaId)
      .then((list) => {
        if (cancelled) return;
        setParcelas(list);
        // Honour the preselection from ParcelaDetail if it still exists in
        // the finca; otherwise fall back to the first one. The defensive
        // `find` guards against a stale param where the parcela was deleted
        // between navigations — in that case we just default rather than
        // silently leave nothing selected.
        const preselected =
          preselectedParcelaId &&
          list.some((p) => p.id === preselectedParcelaId)
            ? preselectedParcelaId
            : (list[0]?.id ?? null);
        setParcelaId(preselected);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Error cargando parcelas',
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingParcelas(false);
      });
    // Campañas load independently — failure here just leaves the optional
    // campaña picker empty, it must not block the screen.
    void campanasService
      .listByFinca(fincaId)
      .then((list) => {
        if (!cancelled) setCampanas(list);
      })
      .catch(() => {
        /* silent: campaña tag is optional */
      });
    return () => {
      cancelled = true;
    };
  }, [fincaId, preselectedParcelaId]);

  async function handlePick(source: 'camera' | 'library'): Promise<void> {
    if (localPhotos.length >= MAX_PHOTOS) {
      setError(`Máximo ${MAX_PHOTOS} fotos por actividad.`);
      return;
    }
    setError(null);
    try {
      const uri =
        source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
      if (uri) setLocalPhotos((prev) => [...prev, uri]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo seleccionar la imagen',
      );
    }
  }

  function removePhoto(index: number): void {
    setLocalPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  function validationError(): string | null {
    if (!parcelaId) return 'Selecciona una parcela.';
    if (!ISO_RE.test(performedAt))
      return 'Fecha inválida (YYYY-MM-DD).';
    if (costEur.trim().length > 0) {
      const n = parseEsNumber(costEur);
      if (n === null || n < 0) return 'Coste inválido.';
    }
    return null;
  }

  async function onSubmit(): Promise<void> {
    const v = validationError();
    if (v) {
      setError(v);
      return;
    }
    if (!parcelaId) return;

    // Validate fitosanitario before any expensive work (uploads). Skip the
    // check entirely when the type isn't a phytosanitary treatment — the
    // draft state is just dormant in that case.
    let fitosanitarioPayload: ReturnType<
      typeof parseFitosanitarioDraft
    >['value'] = undefined;
    if (type === 'tratamiento_fitosanitario') {
      const parsed = parseFitosanitarioDraft(fitoDraft);
      if (parsed.error) {
        setError(parsed.error);
        return;
      }
      fitosanitarioPayload = parsed.value;
    }

    setSubmitting(true);
    setError(null);
    try {
      const trimmedDesc = description.trim();
      const cost = costEur.trim().length > 0 ? parseEsNumber(costEur) : null;

      // Upload photos sequentially so progress can be reported and a failure
      // on photo N doesn't leave orphan uploads from 1..N-1 without context.
      const uploaded: string[] = [];
      for (let i = 0; i < localPhotos.length; i++) {
        setUploadStage(`Subiendo foto ${i + 1}/${localPhotos.length}…`);
        const url = await uploadActividadImage(localPhotos[i]!);
        uploaded.push(url);
      }
      setUploadStage(null);

      const created = await actividadesService.create({
        parcelaId,
        type,
        performedAt,
        ...(trimmedDesc.length > 0 ? { description: trimmedDesc } : {}),
        ...(cost !== null ? { costEur: cost } : {}),
        ...(uploaded.length > 0 ? { photos: uploaded } : {}),
        ...(fitosanitarioPayload ? { fitosanitario: fitosanitarioPayload } : {}),
        ...(campanaId ? { campanaId } : {}),
        ...(!TIPOS_SIN_DGC.includes(type) && dgcs.length > 0
          ? {
              dgcs:
                type === 'tratamiento_fitosanitario' && estadoFenologico !== null
                  ? dgcs.map((d) => ({ ...d, datos: { estadoFenologico } }))
                  : dgcs,
            }
          : {}),
        ...(type === 'tratamiento_fitosanitario' && Object.keys(datosCue).length > 0 ? { datosCue: { ...datosCue } } : {}),
      });
      if (type === 'tratamiento_fitosanitario' && fitosanitarioPayload) {
        const parcelaName = parcelas.find((p) => p.id === parcelaId)?.name ?? '';
        void scheduleDeadlineNotification(
          created.id,
          fitosanitarioPayload.productoComercial,
          parcelaName,
          fitosanitarioPayload.plazoSeguridadDias,
          performedAt,
        );
        void scheduleRegistroReminder(created.id, parcelaName, performedAt);
      }
      navigation.replace('ActividadDetail', {
        actividadId: created.id,
        fincaId,
      });
    } catch (err) {
      // Offline path: the create request was persisted to the queue and
      // will replay when the network's back. We can't navigate to the
      // detail screen because the actividad doesn't exist server-side
      // yet — just confirm and go back to the list, where the offline
      // badge surfaces the pending count.
      if (err instanceof OfflineQueuedError) {
        Alert.alert(
          'Guardado para sincronizar',
          'Sin conexión. La actividad se enviará automáticamente cuando vuelva internet. Las fotos ya subidas se mantienen.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(
          err instanceof Error ? err.message : 'No se pudo crear la actividad',
        );
      }
    } finally {
      setSubmitting(false);
      setUploadStage(null);
    }
  }

  if (loadingParcelas) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (parcelas.length === 0) {
    return (
      <Screen>
        <FormHeader icon="notebook-plus-outline" title="Nueva actividad" />
        <View style={styles.empty}>
          <IconCircle name="map-marker-radius" size={64} />
          <Text style={styles.emptyText}>
            Esta finca no tiene parcelas. Añade una parcela antes de registrar
            actividades.
          </Text>
        </View>
        <Button title="Volver" icon="arrow-left" variant="ghost" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="notebook-plus-outline"
          title="Nueva actividad"
          subtitle="Una labor en una parcela: tratamiento, riego, poda…"
        />

        <ActividadMainFields
          parcelas={parcelas}
          parcelaId={parcelaId}
          onParcela={setParcelaId}
          type={type}
          onType={setType}
          campanas={campanas}
          campanaId={campanaId}
          onCampana={setCampanaId}
          performedAt={performedAt}
          onPerformedAt={setPerformedAt}
          costEur={costEur}
          onCostEur={setCostEur}
          description={description}
          onDescription={setDescription}
        />

        {!TIPOS_SIN_DGC.includes(type) ? (
          <FormSection
            icon="vector-square"
            title="Parcelas (DGC) del cuaderno"
            hint="Las DGC del Registro sobre las que hiciste esta labor. Puedes elegir de varias parcelas."
          >
            <DgcSelector
              parcelas={parcelas}
              parcelaPrincipalId={parcelaId}
              value={dgcs}
              onChange={setDgcs}
              disabled={submitting}
            />
          </FormSection>
        ) : null}

        {type === 'tratamiento_fitosanitario' ? (
          <TratamFitoFields
            value={datosCue}
            onChange={setDatosCue}
            estadoFenologico={estadoFenologico}
            onEstadoFenologico={setEstadoFenologico}
            catalogos={catalogos}
            loading={cargandoCatalogos}
          />
        ) : null}

        {type === 'tratamiento_fitosanitario' ? (
          <FitosanitarioFields
            value={fitoDraft}
            onChange={setFitoDraft}
            disabled={submitting}
            parcelaAreaHa={parcelas.find((p) => p.id === parcelaId)?.areaHa ?? null}
            prefillNote={prefillNote}
          />
        ) : null}

        <PhotoPickerSection
          photos={localPhotos.map((uri, idx) => ({
            key: `${uri}-${idx}`,
            uri,
            onRemove: () => removePhoto(idx),
          }))}
          max={MAX_PHOTOS}
          onPick={(source) => void handlePick(source)}
          disabled={submitting}
        />

        {uploadStage ? (
          <View style={styles.stage}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.stageText}>{uploadStage}</Text>
          </View>
        ) : null}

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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  stageText: {
    ...typography.body,
    color: theme.colors.textMuted,
  },
  empty: { alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.lg },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
});
