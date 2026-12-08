import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AvisoCue } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

/**
 * Lo que falta o está mal para enviar la anotación a la Junta. Los obligatorios
 * impiden el envío; los recomendados solo avisan. Cada uno lleva a corregirlo.
 */
export function AvisosCue({ avisos, onIrAlCampo }: { avisos: AvisoCue[]; onIrAlCampo?: (a: AvisoCue) => void }): JSX.Element | null {
  if (avisos.length === 0) return null;
  const ordenados = [...avisos].sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'obligatorio' ? -1 : 1));
  return (
    <View style={styles.lista}>
      {ordenados.map((a, i) => (
        <View key={`${a.ruta}-${i}`} style={styles.fila}>
          <MaterialCommunityIcons
            name={a.nivel === 'obligatorio' ? 'alert-circle-outline' : 'information-outline'}
            size={18}
            color={a.nivel === 'obligatorio' ? theme.colors.danger : theme.colors.textMuted}
          />
          <Text style={styles.texto}>{a.mensaje}</Text>
          {onIrAlCampo ? (
            <Pressable onPress={() => onIrAlCampo(a)} hitSlop={8} accessibilityLabel="Ir al campo">
              <Text style={styles.ir}>Ir al campo</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: theme.spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm },
  texto: { ...typography.body, color: theme.colors.text, flex: 1 },
  ir: { ...typography.label, color: theme.colors.primary },
});
