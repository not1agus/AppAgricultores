import { StyleSheet, Text, View } from 'react-native';

import type { PendienteMigracion } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const CAMPO: Record<PendienteMigracion['campo'], string> = {
  problematica: 'Plaga o enfermedad',
  justificaciones: 'Por qué se trata',
  eficacia: 'Eficacia',
  numRegistro: 'Número de registro (máx. 10 caracteres)',
  unidad: 'Unidad del producto',
  aplicador: 'ROPO del aplicador',
};

/**
 * Aviso "Revisa este tratamiento": el tratamiento se apuntó con el formulario antiguo
 * y estos datos hay que elegirlos del catálogo oficial. Muestra lo escrito y una sugerencia.
 */
export function RevisarTratamiento({ pendientes }: { pendientes: PendienteMigracion[] }): JSX.Element | null {
  if (pendientes.length === 0) return null;
  return (
    <View style={styles.caja}>
      <Text style={styles.titulo}>Revisa este tratamiento</Text>
      <Text style={styles.texto}>
        Se apuntó con el formulario anterior. Hemos copiado lo que encaja con el cuaderno oficial; esto tienes que elegirlo tú:
      </Text>
      {pendientes.map((p) => (
        <Text key={p.campo} style={styles.texto}>
          • {CAMPO[p.campo]}
          {p.textoOriginal ? `: escribiste «${p.textoOriginal}»` : ''}
          {p.sugerencia ? `. ¿Es «${p.sugerencia.descripcion}» (código ${p.sugerencia.codigo})?` : ''}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    backgroundColor: '#8A5F121F',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  titulo: { ...typography.body, fontWeight: '700', color: '#8A5F12' },
  texto: { ...typography.body, color: theme.colors.text },
});
