import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CatalogPicker } from '@/components/CatalogPicker';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { TextField } from '@/components/TextField';
import type { Maquinaria } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Borrador = Partial<Maquinaria>;

const completa = (b: Borrador): b is Maquinaria =>
  Boolean(b.tipoMaquinariaUne?.trim()) &&
  b.potencia !== undefined &&
  b.unidadesMedida !== undefined &&
  b.tipoEnergia !== undefined &&
  b.numRepeticiones !== undefined &&
  b.duracion !== undefined;

/**
 * Máquinas usadas (Cosecha, Siembra, Labores). La Junta pide todos los datos de cada
 * una, así que se rellena aparte y solo se añade cuando está completa.
 */
export function MaquinariaFields({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: Maquinaria[];
  onChange: (v: Maquinaria[]) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const nombre = (c: string, codigo: number) => catalogos[c]?.find((i) => i.codigo === codigo)?.descripcion ?? String(codigo);
  const set = (p: Borrador) => setBorrador((b) => ({ ...(b ?? {}), ...p }));

  return (
    <View>
      {value.map((m, i) => (
        <View key={i} style={styles.fila}>
          <Text style={[styles.texto, styles.flex]}>
            {m.tipoMaquinariaUne} · {m.potencia} {nombre('unidad', m.unidadesMedida)} · {nombre('tipo_energia', m.tipoEnergia)} ·{' '}
            {m.numRepeticiones} pasada{m.numRepeticiones === 1 ? '' : 's'} · {m.duracion} h
          </Text>
          <Button title="Quitar" icon="trash-can-outline" variant="ghost" onPress={() => onChange(value.filter((_, j) => j !== i))} />
        </View>
      ))}
      {borrador ? (
        <View>
          <TextField
            label="Tipo de maquinaria (código UNE)"
            icon="tractor"
            value={borrador.tipoMaquinariaUne ?? ''}
            onChangeText={(t) => set({ tipoMaquinariaUne: t.slice(0, 12) })}
            autoCapitalize="characters"
          />
          <CampoNumero label="Potencia" icon="engine-outline" value={borrador.potencia} onChange={(v) => set({ potencia: v })} />
          <CatalogPicker
            label="Unidad de la potencia"
            items={opciones(catalogos, 'unidad', borrador.unidadesMedida !== undefined ? [borrador.unidadesMedida] : [])}
            value={borrador.unidadesMedida !== undefined ? [borrador.unidadesMedida] : []}
            onChange={(v) => set({ unidadesMedida: v[0] })}
            loading={loading}
          />
          <CatalogPicker
            label="Tipo de energía"
            items={opciones(catalogos, 'tipo_energia', borrador.tipoEnergia !== undefined ? [borrador.tipoEnergia] : [])}
            value={borrador.tipoEnergia !== undefined ? [borrador.tipoEnergia] : []}
            onChange={(v) => set({ tipoEnergia: v[0] })}
            loading={loading}
          />
          <CampoNumero label="Número de pasadas" icon="repeat" value={borrador.numRepeticiones} onChange={(v) => set({ numRepeticiones: v })} entero />
          <CampoNumero label="Duración (horas)" icon="timer-outline" value={borrador.duracion} onChange={(v) => set({ duracion: v })} entero />
          <View style={styles.acciones}>
            <Button title="Cancelar" variant="ghost" onPress={() => setBorrador(null)} style={styles.flex} />
            <Button
              title="Añadir"
              icon="check"
              disabled={!completa(borrador)}
              onPress={() => {
                if (!completa(borrador)) return;
                onChange([...value, borrador]);
                setBorrador(null);
              }}
              style={styles.flex}
            />
          </View>
          {!completa(borrador) ? <Text style={styles.ayuda}>La Junta pide todos los datos de cada máquina.</Text> : null}
        </View>
      ) : (
        <Button title="Añadir máquina" icon="plus" variant="secondary" onPress={() => setBorrador({})} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  texto: { ...typography.body, fontSize: 14, color: theme.colors.text },
  acciones: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  ayuda: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginBottom: theme.spacing.sm },
});
