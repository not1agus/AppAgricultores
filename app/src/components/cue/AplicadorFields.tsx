import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { TextField } from '@/components/TextField';
import type { Aplicador, EquipoAplicador } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { leerNumero, numeroATexto } from '@/utils/numero';

const NUEVO: Aplicador = { numRopo: '', equipo: { aplicacionManual: false } };

const texto = (t: string) => (t.trim() ? t.trim() : undefined);
const numero = (t: string) => leerNumero(t) ?? undefined;
const entero = (t: string) => {
  const n = leerNumero(t);
  return n === null ? undefined : Math.trunc(n);
};

/**
 * Quién aplicó el tratamiento (ROPO) y con qué equipo. El equipo lleva ROMA o
 * REGANIP, nunca los dos.
 */
export function AplicadorFields({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: Aplicador[];
  onChange: (v: Aplicador[]) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const cambiar = (i: number, a: Aplicador) => onChange(value.map((x, j) => (j === i ? a : x)));
  const equipo = (i: number, a: Aplicador, e: Partial<EquipoAplicador>) => cambiar(i, { ...a, equipo: { ...a.equipo, ...e } });

  return (
    <View>
      {value.map((a, i) => (
        <View key={i} style={styles.aplicador}>
          <Text style={styles.titulo}>Aplicador {i + 1}</Text>
          <TextField
            label="ROPO del aplicador o de la empresa"
            icon="card-account-details-outline"
            value={a.numRopo}
            onChangeText={(t) => cambiar(i, { ...a, numRopo: t })}
            autoCapitalize="characters"
          />
          <View style={styles.chips}>
            <Chip label="Con maquinaria" selected={!a.equipo.aplicacionManual} onPress={() => equipo(i, a, { aplicacionManual: false })} />
            <Chip label="Aplicación manual" selected={a.equipo.aplicacionManual} onPress={() => equipo(i, a, { aplicacionManual: true })} />
          </View>
          <View style={styles.chips}>
            <Chip label="Equipo propio" selected={a.equipo.equipoPropio === true} onPress={() => equipo(i, a, { equipoPropio: true })} />
            <Chip label="Equipo ajeno" selected={a.equipo.equipoPropio === false} onPress={() => equipo(i, a, { equipoPropio: false })} />
          </View>
          <TextField
            label="Nº ROMA del equipo"
            icon="tractor"
            value={a.equipo.numRoma ?? ''}
            onChangeText={(t) => equipo(i, a, { numRoma: texto(t) })}
            autoCapitalize="characters"
            errorText={a.equipo.numRoma && a.equipo.numReganip ? 'ROMA o REGANIP, nunca los dos' : undefined}
          />
          <TextField
            label="Nº REGANIP del equipo"
            icon="tractor-variant"
            value={a.equipo.numReganip ?? ''}
            onChangeText={(t) => equipo(i, a, { numReganip: texto(t) })}
            autoCapitalize="characters"
          />
          <TextField
            label="Equipo o maquinaria (descripción)"
            icon="cog-outline"
            value={a.equipo.idEquipoAplicador ?? ''}
            onChangeText={(t) => equipo(i, a, { idEquipoAplicador: texto(t) })}
            placeholder="Ej. Atomizador arrastrado"
          />
          <CatalogPicker
            label="Tipo de energía"
            items={opciones(catalogos, 'tipo_energia', a.equipo.tipoEnergia ? [a.equipo.tipoEnergia] : [])}
            value={a.equipo.tipoEnergia ? [a.equipo.tipoEnergia] : []}
            onChange={(v) => equipo(i, a, { tipoEnergia: v[0] })}
            optional
            loading={loading}
          />
          <TextField
            label="Potencia"
            icon="engine-outline"
            value={numeroATexto(a.equipo.potencia)}
            onChangeText={(t) => equipo(i, a, { potencia: numero(t) })}
            keyboardType="decimal-pad"
          />
          <TextField
            label="Número de pasadas"
            icon="repeat"
            value={numeroATexto(a.equipo.numRepeticiones)}
            onChangeText={(t) => equipo(i, a, { numRepeticiones: entero(t) })}
            keyboardType="number-pad"
          />
          <TextField
            label="Duración (horas)"
            icon="timer-outline"
            value={numeroATexto(a.equipo.duracion)}
            onChangeText={(t) => equipo(i, a, { duracion: numero(t) })}
            keyboardType="decimal-pad"
          />
          <Button title="Quitar aplicador" icon="trash-can-outline" variant="ghost" onPress={() => onChange(value.filter((_, j) => j !== i))} />
        </View>
      ))}
      <Button title="Añadir aplicador" icon="plus" variant="secondary" onPress={() => onChange([...value, { ...NUEVO, equipo: { ...NUEVO.equipo } }])} />
    </View>
  );
}

const styles = StyleSheet.create({
  aplicador: { marginBottom: theme.spacing.lg },
  titulo: { ...typography.body, fontWeight: '600', color: theme.colors.text, marginBottom: theme.spacing.sm },
  chips: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
});
