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
import { DgcSelector } from '@/components/cue/DgcSelector';
import { CosechaFields } from '@/components/cue/secciones/CosechaFields';
import { TratamFitoFields } from '@/components/cue/secciones/TratamFitoFields';
import { VentaFields } from '@/components/cue/secciones/VentaFields';
import { type CatalogoConVersion, catalogosService } from '@/services/catalogos.service';
import {
  type CosechaDatos,
  PRODUCTO_ACEITUNAS,
  type PendienteMigracion,
  TIPOS_CON_DATOS_CUE,
  type TratamFitoDatos,
  type VentaDatos,
  catalogosDeTipo,
  datosCueIniciales,
  propuestaDesdeFitosanitario,
} from '@/services/cue.service';
import { RevisarTratamiento } from '@/components/cue/RevisarTratamiento';
import { FormActions } from '@/components/FormActions';
import { FormSection } from '@/components/FormSection';
import { FormHeader } from '@/components/FormHeader';
import { PhotoPickerSection } from '@/components/PhotoPickerSection';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import {
  Actividad,
  ActividadDgc,
  ActividadType,
  TIPOS_SIN_DGC,
  actividadesService,
} from '@/services/actividades.service';
import { Campana, campanasService } from '@/services/campanas.service';
import { OfflineQueuedError } from '@/services/mutationQueue.service';
import {
  cancelDeadlineNotification,
  scheduleDeadlineNotification,
} from '@/services/notifications.service';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import { uploadActividadImage } from '@/services/storage.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'EditActividad'>;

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

/** DGC elegidas y su superficie tratada, para saber si han cambiado. */
function firmaDgcs(dgcs: ActividadDgc[]): string {
  return dgcs
    .map((d) => `${d.dgcId}:${d.superficieHa ?? ''}`)
    .sort()
    .join(',');
}

function parseEsNumber(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function EditActividadScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { actividadId } = route.params;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Type/date/description/cost are the only mutable scalar fields — parcelaId
  // is intentionally immutable (moving an actividad between parcelas would
  // fracture the cuaderno audit trail; delete + recreate is the safe path).
  const [type, setType] = useState<ActividadType>('tratamiento_fitosanitario');
  const [performedAt, setPerformedAt] = useState('');
  const [description, setDescription] = useState('');
  const [costEur, setCostEur] = useState('');

  // Photo state split: already-uploaded Storage URLs the user can drop, plus
  // newly-picked local URIs that still need uploading on save.
  const [remoteUrls, setRemoteUrls] = useState<string[]>([]);
  const [newLocalUris, setNewLocalUris] = useState<string[]>([]);

  // Fitosanitario draft + a flag tracking whether the loaded actividad came
  // with one. We need that flag separately because if the user changes the
  // type away from tratamiento_fitosanitario we have to explicitly send
  // `fitosanitario: null` to clear the stored block — otherwise the DB CHECK
  // constraint would reject the update.
  const [originalHadFito, setOriginalHadFito] = useState(false);

  // Parcela name — resolved during initial load; used to re-schedule the
  // plazo de seguridad notification if the user edits a tratamiento.
  const [parcelaName, setParcelaName] = useState('');

  // Optional campaña tag. campanaId === null means "not tagged".
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [campanaId, setCampanaId] = useState<string | null>(null);

  // DGC de la actividad; se envían solo si el usuario las cambia.
  const [parcelaId, setParcelaId] = useState<string | null>(null);
  const [parcelasFinca, setParcelasFinca] = useState<Parcela[]>([]);
  const [dgcs, setDgcs] = useState<ActividadDgc[]>([]);
  const [dgcsOriginales, setDgcsOriginales] = useState('');

  // Datos del cuaderno de la Junta de la sección del tipo (TratamFito, Cosecha, ComercializacionVD).
  const [datosCue, setDatosCue] = useState<Record<string, unknown>>({});
  // Tipo al que pertenecen esos datos: si se cambia el tipo, se empieza con los del nuevo.
  const [tipoDeDatos, setTipoDeDatos] = useState<ActividadType | null>(null);
  const [estadoFenologico, setEstadoFenologico] = useState<number | null>(null);
  const [estadoOriginal, setEstadoOriginal] = useState<number | null>(null);
  const [productoCosechado, setProductoCosechado] = useState<number | null>(PRODUCTO_ACEITUNAS);
  const [productoOriginal, setProductoOriginal] = useState<number | null>(PRODUCTO_ACEITUNAS);
  const [catalogos, setCatalogos] = useState<Record<string, CatalogoConVersion['items']>>({});
  const [cargandoCatalogos, setCargandoCatalogos] = useState(false);
  const [pendientes, setPendientes] = useState<PendienteMigracion[]>([]);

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

  useEffect(() => {
    if (tipoDeDatos === null || tipoDeDatos === type) return;
    setDatosCue(datosCueIniciales(type));
    setTipoDeDatos(type);
  }, [type, tipoDeDatos]);

  useEffect(() => {
    let cancelled = false;
    actividadesService
      .getById(actividadId)
      .then((a: Actividad) => {
        if (cancelled) return;
        setType(a.type);
        setPerformedAt(a.performedAt);
        setDescription(a.description ?? '');
        setCostEur(a.costEur !== null ? String(a.costEur) : '');
        setRemoteUrls(a.photos);
        setCampanaId(a.campanaId);
        setParcelaId(a.parcelaId);
        setDgcs((a.dgcs ?? []).map((d) => ({ dgcId: d.dgcId, superficieHa: d.superficieHa ?? null })));
        setDgcsOriginales(firmaDgcs(a.dgcs ?? []));
        setDatosCue(a.datosCue ?? datosCueIniciales(a.type));
        setTipoDeDatos(a.type);
        const producto = (a.dgcs ?? [])[0]?.datos?.productoCosechado;
        setProductoCosechado(typeof producto === 'number' ? producto : PRODUCTO_ACEITUNAS);
        setProductoOriginal(typeof producto === 'number' ? producto : null);
        const estado = (a.dgcs ?? [])[0]?.datos?.estadoFenologico;
        setEstadoFenologico(typeof estado === 'number' ? estado : null);
        setEstadoOriginal(typeof estado === 'number' ? estado : null);
        // Tratamiento del formulario antiguo: se precarga el formato del cuaderno.
        if (a.type === 'tratamiento_fitosanitario' && !a.datosCue && a.fitosanitario) {
          void propuestaDesdeFitosanitario(actividadId)
            .then((p) => {
              if (cancelled || !p) return;
              setDatosCue(p.datos as Record<string, unknown>);
              if (p.estadoFenologico !== null && typeof estado !== 'number') setEstadoFenologico(p.estadoFenologico);
              setPendientes(p.pendientes);
            })
            .catch(() => undefined);
        }
        if (a.fitosanitario) {
          setOriginalHadFito(true);
        }
        // Resolve the finca via the parcela, then load that finca's
        // campañas to populate the optional picker. Failure is silent —
        // the tag is optional.
        void parcelasService
          .getById(a.parcelaId)
          .then((p) => {
            if (!cancelled) {
              setParcelaName(p.name);
            }
            void parcelasService
              .listByFinca(p.fincaId)
              .then((l) => {
                if (!cancelled) setParcelasFinca(l);
              })
              .catch(() => undefined);
            return campanasService.listByFinca(p.fincaId);
          })
          .then((list) => {
            if (!cancelled) setCampanas(list);
          })
          .catch(() => {
            /* silent: parcela name + campaña tag are optional */
          });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Error cargando actividad',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [actividadId]);

  const totalPhotos = remoteUrls.length + newLocalUris.length;

  async function handlePick(source: 'camera' | 'library'): Promise<void> {
    if (totalPhotos >= MAX_PHOTOS) {
      setError(`Máximo ${MAX_PHOTOS} fotos por actividad.`);
      return;
    }
    setError(null);
    try {
      const uri =
        source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
      if (uri) setNewLocalUris((prev) => [...prev, uri]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo seleccionar la imagen',
      );
    }
  }

  function removeRemote(index: number): void {
    setRemoteUrls((prev) => prev.filter((_, i) => i !== index));
  }

  function removeLocal(index: number): void {
    setNewLocalUris((prev) => prev.filter((_, i) => i !== index));
  }

  function validationError(): string | null {
    if (!ISO_RE.test(performedAt)) return 'Fecha inválida (YYYY-MM-DD).';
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

    // Decide what to send for the fitosanitario field:
    //   * type stays/becomes tratamiento_fitosanitario → parse the draft
    //     (and surface validation errors before doing photo uploads)
    //   * type changed away from it AND the row originally had a block →
    //     send `null` to clear the stored compliance data
    //   * otherwise leave it `undefined` (unchanged)
    // El tratamiento antiguo ya no se edita aquí: el servidor lo rellena desde los datos
    // del cuaderno. Solo se borra si la actividad deja de ser un tratamiento.
    const fitosanitarioPayload: null | undefined =
      type !== 'tratamiento_fitosanitario' && originalHadFito ? null : undefined;

    setSubmitting(true);
    setError(null);
    try {
      const trimmedDesc = description.trim();
      const cost = costEur.trim().length > 0 ? parseEsNumber(costEur) : null;

      const uploadedNew: string[] = [];
      for (let i = 0; i < newLocalUris.length; i++) {
        setUploadStage(`Subiendo foto ${i + 1}/${newLocalUris.length}…`);
        const url = await uploadActividadImage(newLocalUris[i]!);
        uploadedNew.push(url);
      }
      setUploadStage(null);

      // description/costEur use null to clear a previously-set value (backend
      // PATCH accepts null explicitly for both).
      const actualizada = await actividadesService.update(actividadId, {
        type,
        performedAt,
        description: trimmedDesc.length > 0 ? trimmedDesc : null,
        costEur: cost,
        photos: [...remoteUrls, ...uploadedNew],
        ...(fitosanitarioPayload !== undefined
          ? { fitosanitario: fitosanitarioPayload }
          : {}),
        // Always send campanaId: null explicitly unlinks, a string links.
        campanaId,
        // Solo se mandan si hay alguna: sin DGC el backend no deja guardar (y una
        // parcela sin DGC no tiene ninguna que elegir), y el resto de cambios se perdería.
        ...(dgcs.length > 0 &&
        (firmaDgcs(dgcs) !== dgcsOriginales || estadoFenologico !== estadoOriginal || productoCosechado !== productoOriginal) &&
        !TIPOS_SIN_DGC.includes(type)
          ? {
              dgcs: dgcs.map((d) => ({
                dgcId: d.dgcId,
                ...(d.superficieHa ? { superficieHa: d.superficieHa } : {}),
                ...(type === 'tratamiento_fitosanitario' && estadoFenologico !== null ? { datos: { estadoFenologico } } : {}),
                ...(type === 'cosecha' && productoCosechado !== null ? { datos: { productoCosechado } } : {}),
              })),
            }
          : {}),
        ...(TIPOS_CON_DATOS_CUE.includes(type)
          ? { datosCue: Object.keys(datosCue).length > 0 ? { ...datosCue } : null }
          : {}),
      });

      // Keep the plazo de seguridad notification in sync with the edit.
      // scheduleDeadlineNotification cancels any existing notification for
      // this actividadId before scheduling the new one, so calling it here
      // is idempotent and handles both date and product changes.
      if (type === 'tratamiento_fitosanitario' && actualizada.fitosanitario) {
        void scheduleDeadlineNotification(
          actividadId,
          actualizada.fitosanitario.productoComercial,
          parcelaName,
          actualizada.fitosanitario.plazoSeguridadDias,
          performedAt,
        );
      } else if (fitosanitarioPayload === null) {
        // Type changed away from tratamiento_fitosanitario → cancel.
        void cancelDeadlineNotification(actividadId);
      }

      navigation.goBack();
    } catch (err) {
      if (err instanceof OfflineQueuedError) {
        // The PATCH was queued. The detail screen will still show stale
        // data on focus, but the badge there will (eventually) reflect
        // the pending sync. Acceptable v1 tradeoff vs building optimistic
        // local state for every screen.
        Alert.alert(
          'Guardado para sincronizar',
          'Sin conexión. Los cambios se enviarán automáticamente cuando vuelva internet.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar la actividad',
        );
      }
    } finally {
      setSubmitting(false);
      setUploadStage(null);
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
        <FormHeader icon="notebook-edit-outline" title="Editar actividad" />

        <ActividadMainFields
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

        {!TIPOS_SIN_DGC.includes(type) && parcelasFinca.length > 0 ? (
          <FormSection
            icon="vector-square"
            title="Parcelas"
            hint="Elige dónde hiciste esta labor (los recintos de la Junta de cada parcela)."
          >
            <DgcSelector
              parcelas={parcelasFinca}
              parcelaPrincipalId={parcelaId}
              value={dgcs}
              onChange={setDgcs}
              disabled={submitting}
            />
          </FormSection>
        ) : null}

        {type === 'tratamiento_fitosanitario' ? <RevisarTratamiento pendientes={pendientes} /> : null}

        {type === 'tratamiento_fitosanitario' ? (
          <TratamFitoFields
            value={datosCue as TratamFitoDatos}
            onChange={(v) => setDatosCue(v as Record<string, unknown>)}
            estadoFenologico={estadoFenologico}
            onEstadoFenologico={setEstadoFenologico}
            catalogos={catalogos}
            loading={cargandoCatalogos}
          />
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
          photos={[
            ...remoteUrls.map((uri, idx) => ({
              key: `r-${uri}`,
              uri,
              onRemove: () => removeRemote(idx),
            })),
            ...newLocalUris.map((uri, idx) => ({
              key: `l-${uri}-${idx}`,
              uri,
              isNew: true,
              onRemove: () => removeLocal(idx),
            })),
          ]}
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
