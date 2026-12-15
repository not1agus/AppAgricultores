import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ACTIVIDAD_ICONS } from '@/components/actividadIcons';
import { IconCircle } from '@/components/IconCircle';
import { InfoRow } from '@/components/InfoRow';
import { ListRow } from '@/components/ListRow';
import { PillButton } from '@/components/PillButton';
import { PantallaCargando } from '@/components/Esqueleto';
import { Screen } from '@/components/Screen';
import { AvisosCue } from '@/components/cue/AvisosCue';
import { EstadoCuePill } from '@/components/cue/EstadoCuePill';
import { CosechaVentaResumen } from '@/components/cue/CosechaVentaResumen';
import { TratamFitoResumen } from '@/components/cue/TratamFitoResumen';
import { HistorialActividad } from '@/components/HistorialActividad';
import { SectionTitle } from '@/components/SectionTitle';
import type { MainStackParamList } from '@/navigation/types';
import {
  ACTIVIDAD_TYPE_LABELS,
  Actividad,
  Fitosanitario,
  actividadesService,
} from '@/services/actividades.service';
import { type EstadoActividadCue, type TratamFitoDatos, cueService } from '@/services/cue.service';
import { fincasService } from '@/services/fincas.service';
import { campanasService } from '@/services/campanas.service';
import { OfflineQueuedError } from '@/services/mutationQueue.service';
import { cancelDeadlineNotification } from '@/services/notifications.service';
import { Parcela, parcelasService } from '@/services/parcelas.service';
import {
  computePlazoFromActividad,
  formatPlazoDateEs,
} from '@/services/plazoSeguridad.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { confirmDestructive } from '@/utils/confirm';
import { fmtDate } from '@/utils/date';

/** How many prior similar activities to show in the history mini-list.
 * Small cap so the detail screen stays a glance, not a scroll — the
 * full type-filtered cuaderno is one tap away. */
const HISTORY_LIMIT = 4;

type Props = NativeStackScreenProps<MainStackParamList, 'ActividadDetail'>;

const dec = (n: number) => String(n).replace('.', ',');

/** Datos del Cuaderno Digital que el usuario haya rellenado (sin huecos). */
function cdeDetailRows(f: Fitosanitario): Array<[string, string]> {
  const asesor = [f.asesorNombre, f.asesorNif, f.asesorRopo, f.asesorFechaValidacion]
    .filter(Boolean)
    .join(' · ');
  const rows: Array<[string, string | null | undefined]> = [
    ['Cultivo', [f.cultivoEspecie, f.cultivoVariedad].filter(Boolean).join(' · ')],
    ['Superficie tratada', f.superficieTratadaHa != null ? `${dec(f.superficieTratadaHa)} ha` : null],
    ['Justificación', f.justificacion],
    [
      'Cantidad utilizada',
      f.cantidadProducto != null ? `${dec(f.cantidadProducto)} ${f.cantidadUnidad ?? ''}`.trim() : null,
    ],
    ['NIF aplicador', f.operadorNif],
    ['ROPO aplicador', f.operadorRopo],
    ['Equipo', [f.equipoDescripcion, f.equipoRoma ? `ROMA ${f.equipoRoma}` : null].filter(Boolean).join(' · ')],
    ['Eficacia', f.eficacia],
    ['Asesor', asesor],
  ];
  return rows.filter((r): r is [string, string] => Boolean(r[1]));
}

function fmtEur(n: number | null): string {
  if (n === null) return '—';
  return `${n.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

/** Sign-suppressed (the caller adds the leading `+`/`−` glyph) percentage
 * formatter with 0 decimals — the comparison is rough by nature, more
 * decimals would imply false precision. */
function fmtPctSigned(n: number): string {
  const abs = Math.abs(n);
  return abs.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function ActividadDetailScreen({
  route,
  navigation,
}: Props): JSX.Element {
  const { actividadId } = route.params;

  const [actividad, setActividad] = useState<Actividad | null>(null);
  const [estadoCue, setEstadoCue] = useState<EstadoActividadCue | null>(null);
  const [recargaHistorial, setRecargaHistorial] = useState(0);
  // Explotación de la finca: la etiqueta de estado lleva a sus envíos a la Junta.
  const [explotacionId, setExplotacionId] = useState<string | null>(null);
  const [parcela, setParcela] = useState<Parcela | null>(null);
  // Resolved name of the campaña this activity is tagged to (if any).
  const [campanaName, setCampanaName] = useState<string | null>(null);
  const [history, setHistory] = useState<Actividad[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const a = await actividadesService.getById(actividadId);
      setActividad(a);
      void fincasService
        .getById(route.params.fincaId)
        .then((f) => setExplotacionId(f.explotacionId))
        .catch(() => setExplotacionId(null));
      // Resolve parcel name and same-type history in parallel; both are
      // contextual enrichments, so a failure on either side just collapses
      // that section to its empty state instead of blanking the screen.
      const [parcelaResult, historyResult] = await Promise.allSettled([
        parcelasService.getById(a.parcelaId),
        actividadesService.list({ parcelaId: a.parcelaId, type: a.type }),
      ]);
      setParcela(
        parcelaResult.status === 'fulfilled' ? parcelaResult.value : null,
      );
      if (historyResult.status === 'fulfilled') {
        // Drop the current activity from the history list (we're already
        // looking at it) and trust the backend's performedAt-desc ordering.
        // Defensive id tiebreak in case two activities share a date.
        const others = historyResult.value
          .filter((h) => h.id !== a.id)
          .sort((x, y) => {
            if (x.performedAt > y.performedAt) return -1;
            if (x.performedAt < y.performedAt) return 1;
            return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
          });
        setHistory(others);
      } else {
        setHistory([]);
      }
      // Resolve the campaña name if the activity is tagged. Best-effort —
      // a failure just collapses the row.
      if (a.campanaId) {
        try {
          const c = await campanasService.getById(a.campanaId);
          setCampanaName(c.name);
        } catch {
          setCampanaName(null);
        }
      } else {
        setCampanaName(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando actividad');
    }
  }, [actividadId, route.params.fincaId]);

  useEffect(() => {
    const cargarEstado = () => {
      cueService
        .estadoActividad(actividadId)
        .then(setEstadoCue)
        .catch(() => setEstadoCue(null));
    };
    void load().finally(() => setLoading(false));
    cargarEstado();
    // Reload on focus so returning from EditActividad shows fresh data.
    const unsub = navigation.addListener('focus', () => {
      void load();
      cargarEstado();
      setRecargaHistorial((n) => n + 1);
    });
    return unsub;
  }, [load, navigation]);

  async function confirmDelete(): Promise<void> {
    if (!actividad || deleting) return;
    // Ya está (o estuvo) en la Junta: el próximo envío la borrará también allí.
    const enLaJunta = estadoCue?.partes.some((p) => p.estado === 'enviada' || p.estado === 'aceptada') ?? false;
    const ok = await confirmDestructive({
      title: 'Eliminar actividad',
      message: enLaJunta
        ? 'Esta actividad ya se envió al cuaderno de la Junta. Se borrará de Campolivo ahora y de la Junta en el próximo envío. ¿Seguro?'
        : '¿Seguro que quieres eliminar esta actividad? Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
    });
    if (ok) void doDelete();
  }

  async function doDelete(): Promise<void> {
    if (!actividad) return;
    setDeleting(true);
    setError(null);
    try {
      await actividadesService.remove(actividad.id);
      // Cancel any scheduled plazo de seguridad notification — no-op if
      // this isn't a tratamiento fitosanitario or no notification was set.
      void cancelDeadlineNotification(actividad.id);
      navigation.goBack();
    } catch (err) {
      if (err instanceof OfflineQueuedError) {
        // The DELETE was queued. We still pop back to the list — once the
        // sync runs it'll disappear from the listing on next focus reload.
        Alert.alert(
          'Eliminación pendiente',
          'Sin conexión. La eliminación se aplicará cuando vuelva internet.',
          [{ text: 'Aceptar', onPress: () => navigation.goBack() }],
        );
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo eliminar');
        setDeleting(false);
      }
    }
  }

  // Cost delta vs. the previous same-type activity on this parcela. The
  // user's mental model for "is this normal?" is the last comparable
  // event, not an average — averages smooth out the seasonal swings
  // (a poda after a heavy harvest year costs more than after a light one).
  // We surface the delta only when both sides have a recorded cost;
  // null-cost entries (observations, scouting) shouldn't anchor the
  // comparison silently to 0.
  const prevWithCost = useMemo(
    () => history.find((h) => h.costEur !== null) ?? null,
    [history],
  );
  const costDelta = useMemo(() => {
    if (!actividad || actividad.costEur === null || prevWithCost === null) {
      return null;
    }
    const prev = prevWithCost.costEur;
    if (prev === null || prev === 0) return null; // div-by-zero / no signal
    const diff = actividad.costEur - prev;
    return {
      absEur: diff,
      pct: (diff / prev) * 100,
      previousIso: prevWithCost.performedAt,
    };
  }, [actividad, prevWithCost]);

  if (loading || !actividad) {
    if (!error) return <PantallaCargando forma="ficha" />;
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      </Screen>
    );
  }

  // Computed plazo de seguridad (RD 1311/2012). Pure derivation from this
  // actividad alone — no other rows needed because the plazo is anchored to
  // *this* application's date + days. Returns null on non-fitosanitario rows.
  const plazo = computePlazoFromActividad(actividad);

  const fito = actividad.fitosanitario;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <IconCircle name={ACTIVIDAD_ICONS[actividad.type]} size={56} />
          <View style={styles.flex}>
            <Text style={styles.title}>{ACTIVIDAD_TYPE_LABELS[actividad.type]}</Text>
            <Text style={styles.subtitle}>{fmtDate(actividad.performedAt)}</Text>
            {estadoCue && explotacionId && estadoCue.estado !== 'no_aplica' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Abre los envíos a la Junta"
                onPress={() => navigation.navigate('EnvioCue', { explotacionId })}
              >
                <EstadoCuePill estado={estadoCue.estado} />
              </Pressable>
            ) : estadoCue ? (
              <EstadoCuePill estado={estadoCue.estado} />
            ) : null}
          </View>
        </View>

        {estadoCue && (estadoCue.avisos.length > 0 || estadoCue.partes.some((p) => p.avisos.length > 0)) ? (
          <View style={styles.panel}>
            <AvisosCue
              avisos={[...estadoCue.avisos, ...estadoCue.partes.flatMap((p) => p.avisos)].filter(
                (a, i, todos) => todos.findIndex((b) => b.ruta === a.ruta && b.mensaje === a.mensaje) === i,
              )}
              onIrAlCampo={() => navigation.navigate('EditActividad', { actividadId, fincaId: route.params.fincaId })}
            />
          </View>
        ) : null}

        <View style={styles.panel}>
          {/* Parcela is the main exit ramp: only pressable once resolved. */}
          <InfoRow
            icon="map-marker-radius"
            label="Parcela"
            value={parcela?.name ?? actividad.parcelaId}
            onPress={
              parcela
                ? () =>
                    navigation.navigate('ParcelaDetail', {
                      parcelaId: parcela.id,
                      fincaId: route.params.fincaId,
                    })
                : undefined
            }
          />
          {(actividad.dgcs ?? []).length > 0 ? (
            <InfoRow
              icon="vector-square"
              label="Recintos de la Junta"
              value={(actividad.dgcs ?? []).length === 1 ? '1 recinto' : `${(actividad.dgcs ?? []).length} recintos`}
            />
          ) : null}
          <InfoRow
            icon="cash-multiple"
            label="Coste"
            value={
              <View style={styles.costValue}>
                <Text style={styles.costText}>{fmtEur(actividad.costEur)}</Text>
                {costDelta !== null ? (
                  // Up = more expensive than last time (red, the cost-conscious
                  // read); down = cheaper (green). % only: the comparison is rough.
                  <View
                    style={[
                      styles.deltaBadge,
                      costDelta.absEur >= 0 ? styles.deltaUp : styles.deltaDown,
                    ]}
                  >
                    <Icon
                      name={costDelta.absEur >= 0 ? 'arrow-up' : 'arrow-down'}
                      size={12}
                      color={costDelta.absEur >= 0 ? theme.colors.danger : theme.colors.primary}
                    />
                    <Text
                      style={[
                        styles.deltaText,
                        { color: costDelta.absEur >= 0 ? theme.colors.danger : theme.colors.primary },
                      ]}
                    >
                      {fmtPctSigned(costDelta.pct)} % vs anterior
                    </Text>
                  </View>
                ) : null}
              </View>
            }
          />
          {actividad.campanaId ? (
            <InfoRow icon="calendar-range" label="Campaña" value={campanaName ?? '—'} />
          ) : null}
          <InfoRow
            icon="clock-outline"
            label="Registrada"
            value={new Date(actividad.createdAt).toLocaleString('es-ES')}
          />
        </View>

        {actividad.description ? (
          <View style={styles.section}>
            <SectionTitle icon="text-box-outline" title="Notas" />
            <View style={styles.panel}>
              <Text style={styles.notes}>{actividad.description}</Text>
            </View>
          </View>
        ) : null}

        {/* Cuaderno fitosanitario (RD 1311/2012): only on tratamiento rows. */}
        {fito ? (
          <View style={styles.section}>
            <SectionTitle icon="spray" title="Cuaderno fitosanitario" />

            {plazo ? (
              <View style={[styles.plazo, plazo.activo ? styles.plazoActive : styles.plazoOk]}>
                <Icon
                  name={plazo.activo ? 'timer-sand' : 'check-circle-outline'}
                  size={20}
                  color={plazo.activo ? PLAZO_ACTIVE_TEXT : theme.colors.primary}
                />
                <Text
                  style={[
                    styles.plazoText,
                    { color: plazo.activo ? PLAZO_ACTIVE_TEXT : theme.colors.primary },
                  ]}
                >
                  {plazo.activo
                    ? `Apta para recolectar desde el ${formatPlazoDateEs(plazo.expiraEl)}` +
                      (plazo.diasRestantes <= 0
                        ? ' (vence hoy)'
                        : plazo.diasRestantes === 1
                          ? ' (vence mañana)'
                          : ` (faltan ${plazo.diasRestantes} días)`)
                    : `Apta para recolectar desde el ${formatPlazoDateEs(plazo.expiraEl)}`}
                </Text>
              </View>
            ) : null}

            <View style={styles.panel}>
              <InfoRow label="Producto" value={fito.productoComercial} />
              <InfoRow label="Nº registro" value={fito.numeroRegistro} />
              {fito.materiaActiva ? <InfoRow label="Materia activa" value={fito.materiaActiva} /> : null}
              <InfoRow
                label="Dosis"
                value={`${fito.dosis.toLocaleString('es-ES', { maximumFractionDigits: 3 })} ${fito.dosisUnidad}`}
              />
              <InfoRow label="Plaga objetivo" value={fito.plagaObjetivo} />
              <InfoRow
                label="Plazo de seguridad"
                value={`${fito.plazoSeguridadDias} ${fito.plazoSeguridadDias === 1 ? 'día' : 'días'}`}
              />
              {fito.volumenCaldoLHa ? (
                <InfoRow
                  label="Volumen de caldo"
                  value={`${fito.volumenCaldoLHa.toLocaleString('es-ES', { maximumFractionDigits: 0 })} L/ha`}
                />
              ) : null}
              {fito.operadorNombre || fito.operadorCarnet ? (
                <InfoRow
                  label="Operador"
                  value={`${fito.operadorNombre ?? '—'}${fito.operadorCarnet ? ` · ${fito.operadorCarnet}` : ''}`}
                />
              ) : null}
              {cdeDetailRows(fito).map(([label, value]) => (
                <InfoRow key={label} label={label} value={value} />
              ))}
            </View>
          </View>
        ) : null}

        {/* Tratamiento guardado con el formulario del cuaderno sin datos del formato antiguo. */}
        {!fito && actividad.type === 'tratamiento_fitosanitario' && actividad.datosCue && Object.keys(actividad.datosCue).length > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon="spray" title="Cuaderno fitosanitario" />
            <TratamFitoResumen datos={actividad.datosCue as TratamFitoDatos} style={styles.panel} />
          </View>
        ) : null}

        {(actividad.type === 'cosecha' || actividad.type === 'venta') && actividad.datosCue && Object.keys(actividad.datosCue).length > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon={actividad.type === 'cosecha' ? 'basket' : 'cash-register'} title="Cuaderno de la Junta" />
            <CosechaVentaResumen tipo={actividad.type} datos={actividad.datosCue} style={styles.panel} />
          </View>
        ) : null}

        {actividad.photos.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon="image-multiple-outline" title={`Fotos (${actividad.photos.length})`} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              {actividad.photos.map((uri) => (
                <Image key={uri} source={{ uri }} style={styles.photo} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Same-type history on this parcela — only when there's prior context. */}
        {history.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle
              icon="history"
              title={`Historial en esta parcela${
                history.length > HISTORY_LIMIT ? ` · ${HISTORY_LIMIT} de ${history.length}` : ''
              }`}
            />
            {history.slice(0, HISTORY_LIMIT).map((h) => (
              <ListRow
                key={h.id}
                icon={ACTIVIDAD_ICONS[h.type]}
                title={fmtDate(h.performedAt)}
                meta={h.description ?? undefined}
                right={<Text style={styles.historyCost}>{fmtEur(h.costEur)}</Text>}
                onPress={() =>
                  navigation.navigate('ActividadDetail', {
                    actividadId: h.id,
                    fincaId: route.params.fincaId,
                  })
                }
              />
            ))}
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.actions}>
          <PillButton
            icon="pencil-outline"
            label="Editar"
            variant="primary"
            onPress={() =>
              navigation.navigate('EditActividad', {
                actividadId: actividad.id,
                fincaId: route.params.fincaId,
              })
            }
            disabled={deleting}
            style={styles.flex}
          />
          <PillButton
            icon="trash-can-outline"
            label="Eliminar"
            variant="danger"
            onPress={confirmDelete}
            loading={deleting}
            style={styles.flex}
          />
        </View>

        <SectionTitle icon="history" title="Historial" />
        <View style={styles.panel}>
          <HistorialActividad actividadId={actividadId} recarga={recargaHistorial} />
        </View>
      </ScrollView>
    </Screen>
  );
}

// ---------- Styles ----------

const PLAZO_ACTIVE_TEXT = '#5A4200';

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  scroll: { paddingBottom: theme.spacing.xl },
  section: { marginTop: theme.spacing.lg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  title: {
    ...typography.display,
    fontSize: 24,
    color: theme.colors.text,
  },
  subtitle: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 14,
    marginTop: 2,
  },

  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },

  costValue: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 6,
  },
  costText: {
    ...typography.bodyMedium,
    color: theme.colors.text,
    fontSize: 14,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  deltaUp: { backgroundColor: 'rgba(178, 59, 59, 0.10)' },
  deltaDown: { backgroundColor: 'rgba(62, 82, 25, 0.10)' },
  deltaText: {
    ...typography.label,
    fontSize: 11,
  },

  notes: {
    ...typography.body,
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 6,
  },

  plazo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  plazoActive: { backgroundColor: '#FEF6D8' },
  plazoOk: { backgroundColor: 'rgba(62, 82, 25, 0.10)' },
  plazoText: {
    ...typography.bodyMedium,
    flex: 1,
    fontSize: 13,
  },

  photoRow: { gap: theme.spacing.sm },
  photo: {
    width: 160,
    height: 160,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    resizeMode: 'cover',
  },

  historyCost: {
    ...typography.headline,
    fontSize: 14,
    color: theme.colors.text,
  },

  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  error: {
    color: theme.colors.danger,
    marginTop: theme.spacing.sm,
  },
});
