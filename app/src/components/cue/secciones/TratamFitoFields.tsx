import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { AplicadorFields } from '@/components/cue/AplicadorFields';
import { AsesorFields } from '@/components/cue/AsesorFields';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { EficaciaField } from '@/components/cue/EficaciaField';
import { JustificacionesField } from '@/components/cue/JustificacionesField';
import { ProblematicaFields } from '@/components/cue/ProblematicaFields';
import { ProductosFitoFields } from '@/components/cue/ProductosFitoFields';
import { FormSection } from '@/components/FormSection';
import { TextField } from '@/components/TextField';
import type { TratamFitoDatos } from '@/services/cue.service';
import { theme } from '@/theme';

/**
 * Todos los campos oficiales del tratamiento fitosanitario (sección TratamFito del
 * cuaderno de la Junta). `estadoFenologico` se aplica a todas las DGC elegidas.
 */
export function TratamFitoFields({
  value,
  onChange,
  estadoFenologico,
  onEstadoFenologico,
  catalogos,
  loading = false,
}: {
  value: TratamFitoDatos;
  onChange: (v: TratamFitoDatos) => void;
  estadoFenologico: number | null;
  onEstadoFenologico: (v: number | null) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const set = <K extends keyof TratamFitoDatos>(k: K, v: TratamFitoDatos[K]) => onChange({ ...value, [k]: v });
  const otras = value.otrasActuaciones;
  const [hora, setHora] = useState(value.horaTratamiento?.slice(0, 5) ?? '');

  return (
    <>
      <FormSection icon="bug-outline" title="Qué se trata y por qué" hint="Lo que pide el cuaderno oficial de la Junta.">
        <ProblematicaFields value={value.problematica ?? {}} onChange={(v) => set('problematica', v)} catalogos={catalogos} loading={loading} />
        <JustificacionesField value={value.justificaciones ?? []} onChange={(v) => set('justificaciones', v)} catalogos={catalogos} loading={loading} />
        <CatalogPicker
          label="Estado fenológico del cultivo"
          items={opciones(catalogos, 'estado_fenologico', estadoFenologico === null ? [] : [estadoFenologico])}
          value={estadoFenologico === null ? [] : [estadoFenologico]}
          onChange={(v) => onEstadoFenologico(v[0] ?? null)}
          optional
          loading={loading}
        />
      </FormSection>

      <FormSection icon="flask-outline" title="Productos aplicados">
        <ProductosFitoFields value={value.productos ?? []} onChange={(v) => set('productos', v)} catalogos={catalogos} loading={loading} />
      </FormSection>

      <FormSection
        icon="leaf"
        title="Otras actuaciones (sin químicos)"
        hint="Suelta de enemigos naturales, trampas, mallas… Hace falta un producto o una de estas."
      >
        <CatalogPicker
          label="Tipo de medida"
          items={opciones(catalogos, 'tipo_medida_fito', otras ? [otras.tipoMedida] : [])}
          value={otras ? [otras.tipoMedida] : []}
          onChange={(v) => set('otrasActuaciones', v[0] !== undefined ? { ...(otras ?? {}), tipoMedida: v[0] } : undefined)}
          optional
          loading={loading}
        />
        {otras ? (
          <>
            <CampoNumero
              label="Cantidad (solo enemigos naturales, plantas banker, mallas, biológicos y trampas)"
              icon="counter"
              value={otras.cantidad}
              onChange={(n) => set('otrasActuaciones', { ...otras, cantidad: n })}
            />
            <CatalogPicker
              label="Unidad"
              items={opciones(catalogos, 'unidad', otras.unidad ? [otras.unidad] : [])}
              value={otras.unidad ? [otras.unidad] : []}
              onChange={(v) => set('otrasActuaciones', { ...otras, unidad: v[0] })}
              optional
              loading={loading}
            />
            <TextField
              label="Nº registro del medio de defensa (MDF)"
              icon="identifier"
              value={otras.numRegistroMdf ?? ''}
              onChangeText={(t) => set('otrasActuaciones', { ...otras, numRegistroMdf: t.trim() || undefined })}
              autoCapitalize="characters"
            />
          </>
        ) : null}
      </FormSection>

      <FormSection icon="account-hard-hat-outline" title="Quién y con qué lo aplicó">
        <AplicadorFields value={value.aplicadores ?? []} onChange={(v) => set('aplicadores', v)} catalogos={catalogos} loading={loading} />
      </FormSection>

      <FormSection icon="account-tie-outline" title="Asesor">
        <AsesorFields value={value.asesor ?? null} onChange={(v) => set('asesor', v ?? undefined)} />
      </FormSection>

      <FormSection icon="clipboard-check-outline" title="Resultado y detalles">
        <EficaciaField value={value.eficacia ?? null} onChange={(v) => set('eficacia', v ?? undefined)} catalogos={catalogos} loading={loading} />
        <TextField
          label="Hora del tratamiento (HH:MM)"
          icon="clock-outline"
          value={hora}
          onChangeText={(t) => {
            setHora(t);
            set('horaTratamiento', /^([01]?\d|2[0-3]):[0-5]\d$/.test(t.trim()) ? `${t.trim().padStart(5, '0')}:00` : undefined);
          }}
          placeholder="10:30"
        />
        <View style={styles.chips}>
          <Chip label="Sin cubierta" selected={value.actividadCubierta === undefined} onPress={() => set('actividadCubierta', undefined)} />
          <Chip label="Mantener cubierta" selected={value.actividadCubierta === 0} onPress={() => set('actividadCubierta', 0)} />
          <Chip label="Eliminar cubierta" selected={value.actividadCubierta === 1} onPress={() => set('actividadCubierta', 1)} />
        </View>
        <TextField
          label="Observaciones (máx. 150)"
          icon="text"
          value={value.observaciones ?? ''}
          onChangeText={(t) => set('observaciones', t.slice(0, 150) || undefined)}
          multiline
        />
      </FormSection>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
});
