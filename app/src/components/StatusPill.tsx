import { StyleSheet, Text, View } from 'react-native';

import type { TicketStatus } from '@/services/tickets.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const LABEL: Record<TicketStatus, string> = {
  pending: 'Pendiente',
  processing: 'Procesando',
  done: 'OCR listo',
  failed: 'OCR falló',
  manual: 'Manual',
};

const COLOR: Record<TicketStatus, string> = {
  pending: '#6B7066',
  processing: '#8A5F12',
  done: theme.colors.primary,
  failed: theme.colors.danger,
  manual: '#5C6655',
};

interface StatusPillProps {
  status: TicketStatus;
}

/** Estado del ticket: texto del color del estado sobre un fondo suave del mismo tono. */
export function StatusPill({ status }: StatusPillProps): JSX.Element {
  const color = COLOR[status];
  return (
    // `${hex}1F` = same colour at ~12% opacity (tonal pill, DESIGN.md No-Line).
    <View style={[styles.pill, { backgroundColor: `${color}1F` }]}>
      <Text style={[styles.text, { color }]}>{LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
  },
  text: {
    ...typography.label,
    fontSize: 12,
  },
});
