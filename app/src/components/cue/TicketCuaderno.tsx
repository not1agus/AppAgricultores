import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { DgcSelector } from '@/components/cue/DgcSelector';
import { ErrorBox } from '@/components/ErrorBox';
import { InfoRow } from '@/components/InfoRow';
import { PillButton } from '@/components/PillButton';
import { SectionTitle } from '@/components/SectionTitle';
import type { ActividadDgc } from '@/services/actividades.service';
import { type Parcela, parcelasService } from '@/services/parcelas.service';
import { type PropuestaCuaderno, type Ticket, ticketsService } from '@/services/tickets.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { fmtDate } from '@/utils/date';

const FALTA: Record<NonNullable<PropuestaCuaderno['falta']>, string> = {
  campana: 'Asigna una campaña al ticket para poder apuntarlo.',
  fecha: 'Falta la fecha del ticket. Corrígela arriba y guarda.',
  kg: 'Faltan los kg de aceituna. Corrígelos arriba y guarda.',
};

/**
 * Del ticket al cuaderno de la Junta: la venta de esa entrega y la cosecha de la parcela
 * en la campaña (que va sumando los tickets). Enseña lo que se va a apuntar antes de
 * hacerlo, porque la lectura automática se equivoca a menudo.
 */
export function TicketCuaderno({
  ticket,
  onAbrir,
}: {
  ticket: Ticket;
  /** Abre la venta o la cosecha. */
  onAbrir: (actividadId: string) => void;
}): JSX.Element {
  const [propuesta, setPropuesta] = useState<PropuestaCuaderno | null>(null);
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [dgcs, setDgcs] = useState<ActividadDgc[]>([]);
  const [conVenta, setConVenta] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Se vuelve a pedir cada vez que se guarda el ticket (corregir lo leído cambia la propuesta).
  useEffect(() => {
    let cancelado = false;
    setError(null);
    Promise.all([ticketsService.propuestaCuaderno(ticket.id), parcelasService.listByFinca(ticket.fincaId)])
      .then(([p, ps]) => {
        if (cancelado) return;
        setPropuesta(p);
        setParcelas(ps);
        setDgcs(p.dgcIds.map((dgcId) => ({ dgcId, superficieHa: null })));
        setConVenta(p.cosechaId === null || p.ventaId !== null);
      })
      .catch((e: unknown) => !cancelado && setError(e instanceof Error ? e.message : 'No se ha podido cargar.'));
    return () => {
      cancelado = true;
    };
  }, [ticket.id, ticket.fincaId, ticket.updatedAt]);

  async function apuntar(): Promise<void> {
    if (!propuesta || dgcs.length === 0) return;
    setGuardando(true);
    setError(null);
    try {
      const r = await ticketsService.apuntarEnCuaderno(ticket.id, { dgcIds: dgcs.map((d) => d.dgcId), venta: conVenta });
      setPropuesta({ ...propuesta, ventaId: r.ventaId, cosechaId: r.cosechaId });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido apuntar.');
    } finally {
      setGuardando(false);
    }
  }

  const c = propuesta?.campos;
  const yaApuntado = propuesta?.cosechaId != null;

  return (
    <View style={styles.section}>
      <SectionTitle icon="notebook-check-outline" title="Cuaderno de la Junta" />
      <View style={styles.panel}>
        {!propuesta && !error ? <ActivityIndicator color={theme.colors.primary} /> : null}
        {error ? <ErrorBox message={error} /> : null}
        {propuesta && c ? (
          <>
            {yaApuntado ? (
              <View style={styles.hecho}>
                <Icon name="check-circle-outline" size={18} color={theme.colors.primary} />
                <Text style={[styles.hechoTexto, styles.flex]}>
                  {propuesta.ventaId ? 'Apuntada la venta de este día y sumado a la cosecha de la parcela.' : 'Sumado a la cosecha de la parcela (sin venta).'}
                </Text>
              </View>
            ) : (
              <Text style={styles.ayuda}>
                Se apunta la venta de esta entrega y se suma a la cosecha de la parcela en la campaña.
              </Text>
            )}

            <InfoRow label="Fecha" value={c.fecha ? fmtDate(c.fecha) : '—'} />
            <InfoRow label="Aceituna" value={c.kgAceituna != null ? `${c.kgAceituna.toLocaleString('es-ES')} kg` : '—'} />
            <InfoRow label="Almazara" value={c.almazara ?? '—'} />
            <InfoRow label="Nº de ticket" value={c.numeroTicket ?? '—'} />

            {propuesta.avisos.map((a) => (
              <View key={a} style={styles.aviso}>
                <Icon name="alert-outline" size={16} color={theme.colors.secondary} />
                <Text style={[styles.avisoTexto, styles.flex]}>{a}</Text>
              </View>
            ))}

            {propuesta.falta ? (
              <Text style={styles.falta}>{FALTA[propuesta.falta]}</Text>
            ) : (
              <>
                <Text style={styles.titulo}>Parcela</Text>
                {propuesta.dgcIds.length === 0 && !yaApuntado ? (
                  <Text style={styles.ayuda}>No se ha encontrado en tu finca el recinto que viene en el ticket. Elige la parcela.</Text>
                ) : null}
                <DgcSelector parcelas={parcelas} parcelaPrincipalId={propuesta.parcelaId} value={dgcs} onChange={setDgcs} disabled={guardando} />

                <View style={styles.chips}>
                  <Chip label="Es una venta" selected={conVenta} onPress={() => setConVenta(true)} />
                  <Chip label="Aceite propio (maquila)" selected={!conVenta} onPress={() => setConVenta(false)} />
                </View>

                <Text style={styles.revisa}>Revisa los datos: la lectura automática puede equivocarse.</Text>
                <PillButton
                  icon="notebook-plus-outline"
                  label={yaApuntado ? 'Actualizar en el cuaderno' : 'Apuntar en el cuaderno'}
                  variant="primary"
                  onPress={() => void apuntar()}
                  loading={guardando}
                  disabled={dgcs.length === 0}
                />
              </>
            )}

            {yaApuntado ? (
              <View style={styles.enlaces}>
                {propuesta.ventaId ? <PillButton icon="cash-register" label="Ver venta" onPress={() => onAbrir(propuesta.ventaId!)} /> : null}
                <PillButton icon="basket" label="Ver cosecha" onPress={() => onAbrir(propuesta.cosechaId!)} />
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  section: { marginTop: theme.spacing.lg },
  panel: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs },
  ayuda: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginBottom: theme.spacing.xs },
  titulo: { ...typography.label, color: theme.colors.text, marginTop: theme.spacing.sm },
  hecho: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: theme.spacing.xs },
  hechoTexto: { ...typography.bodyMedium, fontSize: 13, color: theme.colors.primary },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  avisoTexto: { ...typography.body, fontSize: 13, color: theme.colors.secondary },
  falta: { ...typography.bodyMedium, fontSize: 13, color: theme.colors.danger, marginTop: theme.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginVertical: theme.spacing.sm },
  revisa: { ...typography.body, fontSize: 12, color: theme.colors.textMuted, marginBottom: theme.spacing.xs },
  enlaces: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
});
