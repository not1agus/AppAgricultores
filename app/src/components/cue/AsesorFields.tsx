import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import type { Asesor } from '@/services/cue.service';
import { theme } from '@/theme';

/** Asesor que validó el tratamiento (opcional en el cuaderno). */
export function AsesorFields({ value, onChange }: { value: Asesor | null; onChange: (v: Asesor | null) => void }): JSX.Element {
  return (
    <View>
      <View style={styles.chips}>
        <Chip label="Sin asesor" selected={value === null} onPress={() => onChange(null)} />
        <Chip label="Con asesor" selected={value !== null} onPress={() => onChange(value ?? { numRopo: '' })} />
      </View>
      {value ? (
        <>
          <TextField
            label="ROPO del asesor"
            icon="card-account-details-outline"
            value={value.numRopo}
            onChangeText={(t) => onChange({ ...value, numRopo: t })}
            autoCapitalize="characters"
          />
          <TextField
            label="Fecha de la recomendación (AAAA-MM-DD)"
            icon="calendar"
            value={value.fecha ?? ''}
            onChangeText={(t) => onChange({ ...value, fecha: t.trim() || undefined })}
            placeholder="2026-04-27"
          />
          <View style={styles.chips}>
            <Chip label="Validado" selected={value.validacion === true} onPress={() => onChange({ ...value, validacion: true })} />
            <Chip label="No validado" selected={value.validacion === false} onPress={() => onChange({ ...value, validacion: false })} />
          </View>
          <View style={styles.chips}>
            <Chip label="Con contrato" selected={value.contrato === true} onPress={() => onChange({ ...value, contrato: !value.contrato })} />
            <Chip
              label="Confirmado"
              selected={value.confirmacion === true}
              onPress={() => onChange({ ...value, confirmacion: !value.confirmacion })}
            />
          </View>
          <TextField
            label="Observaciones del asesor"
            icon="text"
            value={value.observaciones ?? ''}
            onChangeText={(t) => onChange({ ...value, observaciones: t.slice(0, 200) || undefined })}
            multiline
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
});
