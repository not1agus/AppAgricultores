import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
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
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { IconCircle } from '@/components/IconCircle';
import { PhotoPickerSection } from '@/components/PhotoPickerSection';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { ActividadDgc, ActividadType, TIPOS_SIN_DGC, actividadesService } from '@/services/actividades.service';
import { DgcSelector } from '@/components/cue/DgcSelector';
import { CosechaFields } from '@/components/cue/secciones/CosechaFields';
import { TratamFitoFields } from '@/components/cue/secciones/TratamFitoFields';
import { VentaFields } from '@/components/cue/secciones/VentaFields';
import { type CatalogoConVersion, catalogosService } from '@/services/catalogos.service';
import {
  type CosechaDatos,
  PRODUCTO_ACEITUNAS,
  TIPOS_CON_DATOS_CUE,
  type TratamFitoDatos,
  type VentaDatos,
  catalogosDeTipo,
  datosCueIniciales,
} from '@/services/cue.service';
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
  // De qué parcela es cada DGC de la finca; null hasta que se cargan.
  const [parcelaDeDgc, setParcelaDeDgc] = useState<Record<string, string> | null>(null);
  // Datos del cuaderno de la Junta de la sección del tipo elegido (TratamFito, Cosecha, ComercializacionVD).
  const [datosCue, setDatosCue] = useState<Record<string, unknown>>({});
  const [estadoFenologico, setEstadoFenologico] = useState<number | null>(null);
  const [productoCosechado, setProductoCosechado] = useState<number | null>(PRODUCTO_ACEITUNAS);
  const [catalogos, setCatalogos] = useState<Record<string, CatalogoConVersion['items']>>({});
  const [cargandoCatalogos, setCargandoCatalogos] = useState(false);

  const [type, setType] = useState<ActividadType>('tratamiento_fitosanitario');

  // Cada tipo empieza con sus valores por defecto (aceitunas, kg…).
  useEffect(() => setDatosCue(datosCueIniciales(type)), [type]);

  useEffect(() => {
    const faltan = catalogosDeTipo(type).filter((c) => !catalogos[c]);
    if (faltan.length === 0) return;
    setCargandoCatalogos(true);
    catalogosService
      .getCatalogos(faltan)
      .then((r) =>
        setCatalogos((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(r.catalogos).map(([k, v]) => [k, v.items])) })),
      )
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

  // Si la finca tiene DGC, las parcelas se eligen una sola vez, en el selector de DGC;
  // la parcela de la actividad sale de la primera DGC elegida.
  const usaDgc = !TIPOS_SIN_DGC.includes(type) && parcelaDeDgc !== null && Object.keys(parcelaDeDgc).length > 0;

  function validationError(): string | null {
    if (usaDgc && dgcs.length === 0) return 'Elige al menos una parcela.';
    if (!usaDgc && !parcelaId) return 'Selecciona una parcela.';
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
    if (!usaDgc && !parcelaId) return;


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
        ...(usaDgc ? {} : { parcelaId: parcelaId! }),
        type,
        performedAt,
        ...(trimmedDesc.length > 0 ? { description: trimmedDesc } : {}),
        ...(cost !== null ? { costEur: cost } : {}),
        ...(uploaded.length > 0 ? { photos: uploaded } : {}),
        ...(campanaId ? { campanaId } : {}),
        ...(!TIPOS_SIN_DGC.includes(type) && dgcs.length > 0
          ? {
              dgcs:
                type === 'tratamiento_fitosanitario' && estadoFenologico !== null
                  ? dgcs.map((d) => ({ ...d, datos: { estadoFenologico } }))
                  : type === 'cosecha' && productoCosechado !== null
                    ? dgcs.map((d) => ({ ...d, datos: { productoCosechado } }))
                    : dgcs,
            }
          : {}),
        ...(TIPOS_CON_DATOS_CUE.includes(type) && Object.keys(datosCue).length > 0 ? { datosCue: { ...datosCue } } : {}),
      });
      // El servidor rellena el formato antiguo desde los datos del cuaderno (nombre y plazo).
      if (type === 'tratamiento_fitosanitario') {
        const parcelaName = parcelas.find((p) => p.id === created.parcelaId)?.name ?? '';
        if (created.fitosanitario) {
          void scheduleDeadlineNotification(
            created.id,
            created.fitosanitario.productoComercial,
            parcelaName,
            created.fitosanitario.plazoSeguridadDias,
            performedAt,
          );
        }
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

        <PuntoGuia id="tipo-actividad">
          <ActividadMainFields
            parcelas={parcelas}
            parcelaId={parcelaId}
            {...(usaDgc ? {} : { onParcela: setParcelaId })}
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
        </PuntoGuia>

        {!TIPOS_SIN_DGC.includes(type) ? (
          <PuntoGuia id="actividad-parcelas">
            <FormSection
              icon="vector-square"
              title="Parcelas"
              hint="Elige dónde hiciste esta labor (los recintos de la Junta de cada parcela). Puedes elegir varias."
            >
              <DgcSelector
                parcelas={parcelas}
                // Sin la fila «Parcela», solo se proponen DGC si se llegó desde una parcela.
                parcelaPrincipalId={usaDgc ? (preselectedParcelaId ?? null) : parcelaId}
                onCargadas={setParcelaDeDgc}
                value={dgcs}
                onChange={setDgcs}
                disabled={submitting}
              />
            </FormSection>
          </PuntoGuia>
        ) : null}

        {type === 'tratamiento_fitosanitario' ? (
          <PuntoGuia id="actividad-productos">
            <TratamFitoFields
              value={datosCue as TratamFitoDatos}
              onChange={(v) => setDatosCue(v as Record<string, unknown>)}
              estadoFenologico={estadoFenologico}
              onEstadoFenologico={setEstadoFenologico}
              catalogos={catalogos}
              loading={cargandoCatalogos}
            />
          </PuntoGuia>
        ) : null}
        {type === 'cosecha' ? (
          <CosechaFields
            value={datosCue as CosechaDatos}
            onChange={(v) => setDatosCue(v as Record<string, unknown>)}
            productoCosechado={productoCosechado}
            onProductoCosechado={setProductoCosechado}
            catalogos={catalogos}
            loading={cargandoCatalogos}
          />
        ) : null}
        {type === 'venta' ? (
          <VentaFields
            value={datosCue as VentaDatos}
            onChange={(v) => setDatosCue(v as Record<string, unknown>)}
            catalogos={catalogos}
            loading={cargandoCatalogos}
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

        <PuntoGuia id="actividad-guardar">
          <FormActions
            error={error}
            onCancel={() => navigation.goBack()}
            onSubmit={() => void onSubmit()}
            submitLabel="Crear"
            submitIcon="plus"
            submitting={submitting}
          />
        </PuntoGuia>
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
