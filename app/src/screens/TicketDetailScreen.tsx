import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Chip } from '@/components/Chip';
import { IconCircle } from '@/components/IconCircle';
import { PillButton } from '@/components/PillButton';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import { TicketCuaderno } from '@/components/cue/TicketCuaderno';
import { StatusPill } from '@/components/StatusPill';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { Campana, campanasService } from '@/services/campanas.service';
import {
  Ticket,
  TicketFields,
  ticketsService,
} from '@/services/tickets.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { confirmDestructive } from '@/utils/confirm';
import { camposSinLeer } from '@/utils/ticketOcr';

type Props = NativeStackScreenProps<MainStackParamList, 'TicketDetail'>;

type FormState = {
  // Identificación
  numeroTicket: string;
  almazara: string;
  fecha: string;
  // Producción
  kgAceituna: string;
  kgAceite: string;
  rendimientoPct: string;
  calidad: string;
  variedad: string;
  lavada: boolean | null;
  // Económico
  totalEur: string;
  precioUnitarioEur: string;
  // Horarios
  horaInicio: string;
  horaFinal: string;
  duracion: string;
};

const EMPTY_FORM: FormState = {
  numeroTicket: '',
  almazara: '',
  fecha: '',
  kgAceituna: '',
  kgAceite: '',
  rendimientoPct: '',
  calidad: '',
  variedad: '',
  lavada: null,
  totalEur: '',
  precioUnitarioEur: '',
  horaInicio: '',
  horaFinal: '',
  duracion: '',
};

function fieldsToForm(fields: TicketFields | null | undefined): FormState {
  const f = fields ?? {};
  return {
    numeroTicket: f.numeroTicket ?? '',
    almazara: f.almazara ?? '',
    fecha: f.fecha ?? '',
    kgAceituna: f.kgAceituna?.toString() ?? '',
    kgAceite: f.kgAceite?.toString() ?? '',
    rendimientoPct: f.rendimientoPct?.toString() ?? '',
    calidad: f.calidad ?? '',
    variedad: f.variedad ?? '',
    lavada: f.lavada ?? null,
    totalEur: f.totalEur?.toString() ?? '',
    precioUnitarioEur: f.precioUnitarioEur?.toString() ?? '',
    horaInicio: f.horaInicio ?? '',
    horaFinal: f.horaFinal ?? '',
    duracion: f.duracion ?? '',
  };
}

function str(v: string): string | null {
  return v.trim().length > 0 ? v.trim() : null;
}

function parseNumberOrNull(raw: string): number | null {
  const trimmed = raw.replace(',', '.').trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function formToFields(form: FormState): TicketFields {
  return {
    numeroTicket: str(form.numeroTicket),
    almazara: str(form.almazara),
    fecha: str(form.fecha),
    kgAceituna: parseNumberOrNull(form.kgAceituna),
    kgAceite: parseNumberOrNull(form.kgAceite),
    rendimientoPct: parseNumberOrNull(form.rendimientoPct),
    calidad: str(form.calidad),
    variedad: str(form.variedad),
    lavada: form.lavada,
    totalEur: parseNumberOrNull(form.totalEur),
    precioUnitarioEur: parseNumberOrNull(form.precioUnitarioEur),
    horaInicio: str(form.horaInicio),
    horaFinal: str(form.horaFinal),
    duracion: str(form.duracion),
    currency: 'EUR',
  };
}

function fmtPctEs(n: number): string {
  return n
    .toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: false,
    })
    .replace('.', ',');
}

const RENDIMIENTO_TOLERANCE_PCT = 0.5;

function confidenceLabel(c: number | null): {
  text: string;
  color: string;
} {
  if (c === null) return { text: 'OCR sin datos de confianza', color: theme.colors.textMuted };
  const pct = Math.round(c * 100);
  if (pct >= 85) return { text: `Confianza OCR alta (${pct}%)`, color: theme.colors.primary };
  if (pct >= 65) return { text: `Confianza OCR media (${pct}%)`, color: theme.colors.secondary };
  return { text: `Confianza OCR baja (${pct}%) — revisa todos los campos`, color: theme.colors.danger };
}

/** HEIC/HEIF es el formato nativo del iPhone: solo iOS sabe pintarlo, en web
 * y Android el <Image> sale en blanco. Los tickets nuevos ya se suben en JPEG;
 * esto cubre los antiguos. */
function isHeicUrl(url: string): boolean {
  return /\.hei[cf](?:[?#]|$)/i.test(url);
}

export function TicketDetailScreen({ route, navigation }: Props): JSX.Element {
  const { ticketId, fincaId } = route.params;

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [notes, setNotes] = useState('');
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [selectedCampanaId, setSelectedCampanaId] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const [t, cs] = await Promise.all([
        ticketsService.getById(ticketId),
        campanasService.listByFinca(fincaId),
      ]);
      setTicket(t);
      setForm(fieldsToForm(t.corrected ?? t.parsed));
      setNotes(t.notes ?? '');
      setCampanas(cs);
      setSelectedCampanaId(t.campanaId ?? cs[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando ticket');
    }
  }, [ticketId, fincaId]);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  async function saveCorrections(): Promise<void> {
    if (!ticket || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await ticketsService.update(ticket.id, {
        corrected: formToFields(form),
        notes: notes.trim().length > 0 ? notes.trim() : null,
      });
      setTicket(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las correcciones');
    } finally {
      setBusy(false);
    }
  }

  async function rescan(): Promise<void> {
    if (!ticket || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await ticketsService.rescan(ticket.id);
      setTicket(updated);
      setForm(fieldsToForm(updated.corrected ?? updated.parsed));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'El reescaneo OCR falló');
    } finally {
      setBusy(false);
    }
  }

  async function confirm(): Promise<void> {
    if (!ticket || busy) return;
    if (!selectedCampanaId) {
      setError('Crea una campaña antes de confirmar el ticket.');
      return;
    }
    const amount = parseNumberOrNull(form.totalEur);
    if (amount === null) {
      setError('Introduce el importe total antes de confirmar.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await ticketsService.update(ticket.id, {
        corrected: formToFields(form),
        notes: notes.trim().length > 0 ? notes.trim() : null,
      });
      const confirmed = await ticketsService.confirm(ticket.id, {
        campanaId: selectedCampanaId,
        kind: 'gasto',
        category: 'almazara',
      });
      setTicket(confirmed);
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo confirmar');
    } finally {
      setBusy(false);
    }
  }

  // confirmDestructive instead of a multi-button Alert.alert: on the web
  // build Alert only shows a single OK, so "Eliminar" never fired there.
  async function confirmDelete(): Promise<void> {
    if (!ticket || deleting || busy) return;
    const hasTx = ticket.transaccionId !== null;
    const ok = await confirmDestructive({
      title: 'Eliminar ticket',
      message: hasTx
        ? 'Este ticket ya está confirmado como transacción. Al borrar el ticket se elimina la foto y el OCR, pero la transacción asociada se mantiene.'
        : '¿Seguro que quieres eliminar este ticket? Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
    });
    if (ok) void doDelete();
  }

  async function doDelete(): Promise<void> {
    if (!ticket) return;
    setDeleting(true);
    setError(null);
    try {
      await ticketsService.remove(ticket.id);
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar');
      setDeleting(false);
    }
  }

  const canConfirm = useMemo(
    () =>
      ticket !== null &&
      ticket.transaccionId === null &&
      selectedCampanaId !== null &&
      parseNumberOrNull(form.totalEur) !== null,
    [ticket, selectedCampanaId, form.totalEur],
  );

  const computedRendimiento = useMemo(() => {
    const aceituna = parseNumberOrNull(form.kgAceituna);
    const aceite = parseNumberOrNull(form.kgAceite);
    if (aceituna === null || aceite === null) return null;
    if (aceituna <= 0) return null;
    return (aceite / aceituna) * 100;
  }, [form.kgAceituna, form.kgAceite]);

  const enteredRendimiento = useMemo(
    () => parseNumberOrNull(form.rendimientoPct),
    [form.rendimientoPct],
  );

  // Datos esperados que siguen vacíos: se avisa de que el lector no los ha leído.
  const sinLeer = useMemo(() => camposSinLeer(form, ticket?.kind ?? 'ingreso'), [form, ticket?.kind]);

  const rendimientoMismatch =
    computedRendimiento !== null &&
    enteredRendimiento !== null &&
    Math.abs(enteredRendimiento - computedRendimiento) > RENDIMIENTO_TOLERANCE_PCT;

  function autofillRendimiento(): void {
    if (computedRendimiento === null) return;
    setForm((prev) => ({ ...prev, rendimientoPct: fmtPctEs(computedRendimiento) }));
  }

  // Show what the OCR parsed for a field — helps the user spot corrections.
  function parsedHint(key: keyof typeof form): string | null {
    const p = ticket?.parsed;
    if (!p) return null;
    const raw = p[key as keyof TicketFields];
    if (raw === null || raw === undefined || raw === '') return null;
    return String(raw);
  }

  if (loading || !ticket) {
    return (
      <Screen>
        <View style={styles.center}>
          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <ActivityIndicator color={theme.colors.primary} />
          )}
        </View>
      </Screen>
    );
  }

  const conf = confidenceLabel(ticket.ocrConfidence);
  const heicUnsupported = isHeicUrl(ticket.imageUrl) && Platform.OS !== 'ios';
  const showImage = !heicUnsupported && !imageFailed;

  /** "OCR: …" hint under a field, shown only when the OCR read something. */
  function renderOcrHint(field: keyof FormState, suffix = ''): JSX.Element | null {
    const v = parsedHint(field);
    if (!v) return null;
    return (
      <View style={styles.ocrHint}>
        <Icon name="text-recognition" size={12} color={theme.colors.textMuted} />
        <Text style={styles.ocrHintText}>
          OCR: {v}
          {suffix}
        </Text>
      </View>
    );
  }

  return (
    <Screen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Header */}
        <View style={styles.header}>
          <IconCircle name="receipt-text-outline" size={48} />
          <View style={styles.flex}>
            <Text style={styles.title}>Ticket</Text>
            {ticket.status === 'done' || ticket.status === 'failed' ? (
              <View style={styles.confidenceRow}>
                <Icon
                  name={conf.color === theme.colors.primary ? 'shield-check-outline' : 'shield-alert-outline'}
                  size={14}
                  color={conf.color}
                />
                <Text style={[styles.confidence, { color: conf.color }]}>{conf.text}</Text>
              </View>
            ) : null}
          </View>
          <StatusPill status={ticket.status} />
        </View>

        {showImage ? (
          <Image
            source={{ uri: ticket.imageUrl }}
            style={styles.preview}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={[styles.preview, styles.previewFallback]}>
            <Icon name="image-off-outline" size={28} color={theme.colors.textMuted} />
            <Text style={styles.previewFallbackText}>
              {heicUnsupported
                ? 'La foto se subió en formato HEIC (iPhone) y este dispositivo no puede mostrarla. Los datos del ticket no se pierden.'
                : 'No se pudo cargar la foto del ticket.'}
            </Text>
            <PillButton
              icon="download-outline"
              label="Abrir original"
              onPress={() => void Linking.openURL(ticket.imageUrl)}
            />
          </View>
        )}

        {ticket.transaccionId ? (
          <View style={styles.confirmedBanner}>
            <Icon name="check-decagram-outline" size={22} color={theme.colors.primary} />
            <Text style={[styles.confirmedText, styles.flex]}>
              Ya confirmado y vinculado a una transacción.
            </Text>
            <PillButton
              icon="open-in-new"
              label="Ver"
              onPress={() =>
                navigation.navigate('EditTransaccion', {
                  transaccionId: ticket.transaccionId as string,
                })
              }
            />
          </View>
        ) : null}

        {/* Tickets ya leídos (o a mano): de ellos salen la venta y la cosecha del cuaderno. */}
        {ticket.status === 'done' || ticket.status === 'manual' ? (
          <PuntoGuia id="ticket-cuaderno">
            <TicketCuaderno
              ticket={ticket}
              onAbrir={(actividadId) => navigation.navigate('ActividadDetail', { actividadId, fincaId: ticket.fincaId })}
            />
          </PuntoGuia>
        ) : null}

        {ticket.status === 'failed' && !ticket.transaccionId ? (
          <View style={styles.avisoOcr}>
            <Icon name="image-filter-center-focus-weak" size={22} color={theme.colors.danger} />
            <Text style={[styles.avisoOcrText, styles.flex]}>
              No se ha podido leer el ticket. Puede que la foto esté borrosa, hecha de lejos, con poca luz
              o con el ticket doblado. Rellena los datos a mano o pulsa «Reescanear» con una foto nueva.
            </Text>
          </View>
        ) : ticket.status === 'done' && !ticket.transaccionId && sinLeer.length > 0 ? (
          <View style={styles.avisoOcr}>
            <Icon name="image-filter-center-focus-weak" size={22} color={theme.colors.danger} />
            <Text style={[styles.avisoOcrText, styles.flex]}>
              {sinLeer.length === 1 ? 'Falta un dato por leer: ' : `Faltan ${sinLeer.length} datos por leer: `}
              {sinLeer.join(', ')}. Puede que la foto esté borrosa, hecha de lejos, con poca luz o con el ticket
              doblado, y el lector no ha podido rellenarlo todo. Revísalo y complétalo a mano antes de confirmar.
            </Text>
          </View>
        ) : null}

        {/* ── Identificación ── */}
        <PuntoGuia id="ticket-datos" style={styles.section}>
          <SectionTitle icon="barcode" title="Identificación" />
          <View style={styles.panel}>
            <TextField
              label="Nº ticket"
              value={form.numeroTicket}
              onChangeText={(v) => setForm({ ...form, numeroTicket: v })}
              autoCapitalize="characters"
            />
            {renderOcrHint('numeroTicket')}
            <TextField
              label="Almazara"
              value={form.almazara}
              onChangeText={(v) => setForm({ ...form, almazara: v })}
            />
            {renderOcrHint('almazara')}
            <TextField
              label="Fecha (AAAA-MM-DD)"
              value={form.fecha}
              onChangeText={(v) => setForm({ ...form, fecha: v })}
              autoCapitalize="none"
            />
            {renderOcrHint('fecha')}
          </View>
        </PuntoGuia>

        {/* ── Producción ── */}
        <View style={styles.section}>
          <SectionTitle icon="scale-balance" title="Producción" />
          <View style={styles.panel}>
            <TextField
              label="Kg aceituna"
              value={form.kgAceituna}
              onChangeText={(v) => setForm({ ...form, kgAceituna: v })}
              keyboardType="decimal-pad"
            />
            {renderOcrHint('kgAceituna', ' kg')}
            <TextField
              label="Kg aceite"
              value={form.kgAceite}
              onChangeText={(v) => setForm({ ...form, kgAceite: v })}
              keyboardType="decimal-pad"
            />
            {renderOcrHint('kgAceite', ' kg')}
            <TextField
              label="Rendimiento (%)"
              value={form.rendimientoPct}
              onChangeText={(v) => setForm({ ...form, rendimientoPct: v })}
              keyboardType="decimal-pad"
            />
            {computedRendimiento !== null ? (
              <View style={styles.rendimientoHint}>
                {enteredRendimiento === null ? (
                  <Pressable
                    onPress={autofillRendimiento}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Usar rendimiento calculado"
                    style={styles.rendimientoRow}
                  >
                    <Icon name="calculator-variant-outline" size={14} color={theme.colors.primary} />
                    <Text style={styles.rendimientoLink}>
                      Calculado: {fmtPctEs(computedRendimiento)} % · pulsa para rellenar
                    </Text>
                  </Pressable>
                ) : rendimientoMismatch ? (
                  <View style={styles.rendimientoRow}>
                    <Icon name="alert-outline" size={14} color={theme.colors.danger} />
                    <Text style={styles.rendimientoWarn}>
                      Calculado: {fmtPctEs(computedRendimiento)} %, no coincide con el introducido.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.rendimientoRow}>
                    <Icon name="check" size={14} color={theme.colors.primary} />
                    <Text style={styles.rendimientoOk}>
                      Calculado: {fmtPctEs(computedRendimiento)} % (coincide).
                    </Text>
                  </View>
                )}
              </View>
            ) : null}
            <TextField
              label="Calidad"
              value={form.calidad}
              onChangeText={(v) => setForm({ ...form, calidad: v })}
            />
            {renderOcrHint('calidad')}
            <TextField
              label="Variedad"
              value={form.variedad}
              onChangeText={(v) => setForm({ ...form, variedad: v })}
            />
            {renderOcrHint('variedad')}

            <Text style={styles.fieldLabel}>Lavada</Text>
            <View style={styles.chips}>
              {([true, false, null] as Array<boolean | null>).map((v) => {
                const label = v === null ? 'Sin datos' : v ? 'Sí' : 'No';
                return (
                  <Chip
                    key={label}
                    label={label}
                    selected={form.lavada === v}
                    onPress={() => setForm({ ...form, lavada: v })}
                    onCard
                  />
                );
              })}
            </View>
            {ticket.parsed?.lavada !== undefined && ticket.parsed.lavada !== null ? (
              <View style={styles.ocrHint}>
                <Icon name="text-recognition" size={12} color={theme.colors.textMuted} />
                <Text style={styles.ocrHintText}>OCR: {ticket.parsed.lavada ? 'Sí' : 'No'}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ── Económico ── */}
        <View style={styles.section}>
          <SectionTitle icon="cash-multiple" title="Económico" />
          <View style={styles.panel}>
            <TextField
              label="Total (€)"
              value={form.totalEur}
              onChangeText={(v) => setForm({ ...form, totalEur: v })}
              keyboardType="decimal-pad"
            />
            {renderOcrHint('totalEur', ' €')}
            <TextField
              label="Precio/kg (€)"
              value={form.precioUnitarioEur}
              onChangeText={(v) => setForm({ ...form, precioUnitarioEur: v })}
              keyboardType="decimal-pad"
            />
            {renderOcrHint('precioUnitarioEur', ' €/kg')}
          </View>
        </View>

        {/* ── Horarios ── */}
        <View style={styles.section}>
          <SectionTitle icon="clock-outline" title="Horarios" />
          <View style={styles.panel}>
            <TextField
              label="Hora entrada"
              value={form.horaInicio}
              onChangeText={(v) => setForm({ ...form, horaInicio: v })}
              autoCapitalize="none"
            />
            <TextField
              label="Hora salida"
              value={form.horaFinal}
              onChangeText={(v) => setForm({ ...form, horaFinal: v })}
              autoCapitalize="none"
            />
            <TextField
              label="Duración"
              value={form.duracion}
              onChangeText={(v) => setForm({ ...form, duracion: v })}
              autoCapitalize="none"
            />
          </View>
        </View>

        {/* ── Notas ── */}
        <View style={styles.section}>
          <SectionTitle icon="text-box-outline" title="Notas" />
          <View style={styles.panel}>
            <TextField
              label="Notas (opcionales)"
              value={notes}
              onChangeText={setNotes}
              multiline
            />
          </View>
        </View>

        <View style={styles.actionsRow}>
          <PillButton
            icon="content-save-outline"
            label="Guardar"
            onPress={saveCorrections}
            disabled={busy}
            style={styles.flex}
          />
          <PillButton
            icon="refresh"
            label="Reescanear"
            onPress={rescan}
            disabled={busy}
            style={styles.flex}
          />
        </View>

        {/* ── Campaña ── */}
        <View style={styles.section}>
          <SectionTitle icon="calendar-range" title="Campaña" />
          {campanas.length === 0 ? (
            <Text style={styles.empty}>
              No hay campañas en esta finca. Crea una para poder confirmar el ticket.
            </Text>
          ) : (
            <View style={styles.chips}>
              {campanas.map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  selected={c.id === selectedCampanaId}
                  onPress={() => setSelectedCampanaId(c.id)}
                />
              ))}
            </View>
          )}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PillButton
          icon={ticket.transaccionId ? 'check-decagram-outline' : 'check-bold'}
          label={ticket.transaccionId ? 'Ya confirmado' : 'Confirmar como gasto'}
          variant="primary"
          onPress={confirm}
          loading={busy}
          disabled={!canConfirm || busy}
          style={styles.confirm}
        />

        {ticket.ocrRawText ? (
          <View style={styles.section}>
            <SectionTitle icon="text-recognition" title="Texto OCR bruto" />
            <View style={styles.panel}>
              <Text style={styles.rawText}>{ticket.ocrRawText}</Text>
            </View>
          </View>
        ) : null}

        <PillButton
          icon="trash-can-outline"
          label="Eliminar ticket"
          variant="danger"
          onPress={() => void confirmDelete()}
          loading={deleting}
          disabled={busy}
          style={styles.delete}
        />
      </ScrollView>
    </Screen>
  );
}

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
  confidenceRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  confidence: {
    ...typography.label,
    fontSize: 12,
  },
  preview: {
    width: '100%',
    height: 220,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    resizeMode: 'cover',
  },
  previewFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
  },
  previewFallbackText: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  confirmedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  avisoOcr: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  avisoOcrText: {
    ...typography.body,
    color: theme.colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
  confirmedText: {
    ...typography.bodyMedium,
    color: theme.colors.primary,
    fontSize: 13,
  },

  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
  fieldLabel: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  ocrHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    paddingHorizontal: 2,
  },
  ocrHintText: {
    ...typography.label,
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  rendimientoHint: {
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    paddingHorizontal: 2,
  },
  rendimientoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rendimientoOk: {
    ...typography.label,
    flexShrink: 1,
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  rendimientoLink: {
    ...typography.label,
    flexShrink: 1,
    color: theme.colors.primary,
    fontSize: 12,
  },
  rendimientoWarn: {
    ...typography.label,
    flexShrink: 1,
    color: theme.colors.danger,
    fontSize: 12,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },

  actionsRow: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
  confirm: { marginTop: theme.spacing.lg, paddingVertical: 14 },
  empty: {
    ...typography.body,
    color: theme.colors.textMuted,
  },
  error: { color: theme.colors.danger, marginTop: theme.spacing.sm },
  rawText: {
    fontFamily: 'Courier',
    fontSize: 12,
    color: theme.colors.text,
    paddingBottom: theme.spacing.sm,
  },
  delete: { marginTop: theme.spacing.lg },
});
