import { StyleSheet, Text, View } from 'react-native';

import type { EstadoCue } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const TEXTO: Record<EstadoCue, string> = {
  no_aplica: 'No va al cuaderno',
  incompleta: 'Falta información',
  lista: 'Lista para enviar',
  enviada: 'Enviada a la Junta',
  aceptada: 'Aceptada por la Junta',
  rechazada: 'Rechazada por la Junta',
  borrada: 'Borrada',
};

const COLOR: Record<EstadoCue, string> = {
  no_aplica: '#6B7066',
  incompleta: '#8A5F12',
  lista: '#2F5D8A',
  enviada: '#5C6655',
  aceptada: theme.colors.primary,
  rechazada: theme.colors.danger,
  borrada: '#6B7066',
};

/** Estado de la anotación frente al cuaderno de la Junta. */
export function EstadoCuePill({ estado }: { estado: EstadoCue }): JSX.Element {
  const color = COLOR[estado];
  return (
    <View style={[styles.pill, { backgroundColor: `${color}1F` }]}>
      <Text style={[styles.text, { color }]}>{TEXTO[estado]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: theme.radius.pill },
  text: { ...typography.label, fontSize: 12 },
});
