import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { TextField } from '@/components/TextField';
import type { Aplicador, EquipoAplicador } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const NUEVO: Aplicador = { numRopo: '', equipo: { aplicacionManual: false } };

const texto = (t: string) => (t.trim() ? t.trim() : undefined);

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
            <Chip
              label="Aplicación manual"
              selected={a.equipo.aplicacionManual}
              onPress={() =>
                // Sin maquinaria no hay ROMA, REGANIP, energía, potencia ni pasadas: se vacían.
                equipo(i, a, {
                  aplicacionManual: true,
                  numRoma: undefined,
                  numReganip: undefined,
                  tipoEnergia: undefined,
                  potencia: undefined,
                  numRepeticiones: undefined,
                })
              }
            />
          </View>
          <Text style={styles.ayuda}>Manual: con mochila o pistola, sin tractor.</Text>
          <View style={styles.chips}>
            <Chip label="Equipo propio" selected={a.equipo.equipoPropio === true} onPress={() => equipo(i, a, { equipoPropio: true })} />
            <Chip label="Equipo ajeno" selected={a.equipo.equipoPropio === false} onPress={() => equipo(i, a, { equipoPropio: false })} />
          </View>
          <Text style={styles.ayuda}>¿El equipo es tuyo, o de otro (una empresa de servicios, un vecino)?</Text>
          {a.equipo.aplicacionManual ? null : (
            <>
              <TextField
                label="Nº ROMA del equipo"
                icon="tractor"
                value={a.equipo.numRoma ?? ''}
                onChangeText={(t) => equipo(i, a, { numRoma: texto(t) })}
                autoCapitalize="characters"
                errorText={a.equipo.numRoma && a.equipo.numReganip ? 'ROMA o REGANIP, nunca los dos' : undefined}
              />
              <Text style={styles.ayuda}>
                Está en la documentación del tractor o del equipo. Pon solo uno: ROMA, REGANIP o la descripción.
              </Text>
              <TextField
                label="Nº REGANIP del equipo"
                icon="tractor-variant"
                value={a.equipo.numReganip ?? ''}
                onChangeText={(t) => equipo(i, a, { numReganip: texto(t) })}
                autoCapitalize="characters"
              />
              <Text style={styles.ayuda}>Solo si el equipo no está en el ROMA. Viene en el certificado de la inspección (ITEAF).</Text>
            </>
          )}
          <TextField
            label="Equipo o maquinaria (descripción)"
            icon="cog-outline"
            value={a.equipo.idEquipoAplicador ?? ''}
            onChangeText={(t) => equipo(i, a, { idEquipoAplicador: texto(t) })}
            placeholder="Ej. Atomizador arrastrado"
          />
          <Text style={styles.ayuda}>Si no tiene ROMA ni REGANIP, por ejemplo una mochila.</Text>
          {a.equipo.aplicacionManual ? null : (
            <>
              <CatalogPicker
                label="Tipo de energía"
                items={opciones(catalogos, 'tipo_energia', a.equipo.tipoEnergia ? [a.equipo.tipoEnergia] : [])}
                value={a.equipo.tipoEnergia ? [a.equipo.tipoEnergia] : []}
                onChange={(v) => equipo(i, a, { tipoEnergia: v[0] })}
                optional
                loading={loading}
              />
              <CampoNumero
                label="Potencia"
                icon="engine-outline"
                value={a.equipo.potencia}
                onChange={(v) => equipo(i, a, { potencia: v })}
              />
              <CampoNumero
                label="Número de pasadas"
                icon="repeat"
                value={a.equipo.numRepeticiones}
                onChange={(v) => equipo(i, a, { numRepeticiones: v })}
                entero
              />
            </>
          )}
          <CampoNumero
            label="Duración (horas)"
            icon="timer-outline"
            value={a.equipo.duracion}
            onChange={(v) => equipo(i, a, { duracion: v })}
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
  ayuda: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginTop: -theme.spacing.xs, marginBottom: theme.spacing.sm },
});
