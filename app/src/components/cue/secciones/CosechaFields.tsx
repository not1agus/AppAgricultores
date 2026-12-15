import { StyleSheet, View } from 'react-native';

import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { MaquinariaFields } from '@/components/cue/MaquinariaFields';
import { FormSection } from '@/components/FormSection';
import type { CosechaDatos } from '@/services/cue.service';
import { theme } from '@/theme';

type SiNo = 'gestionInsumos' | 'semillasSiembra' | 'plantas' | 'sinCosechado' | 'depositadoSuelo';

const PREGUNTAS: Array<{ campo: SiNo; texto: string }> = [
  { campo: 'gestionInsumos', texto: 'Hay gestión de insumos' },
  { campo: 'semillasSiembra', texto: 'Se han sacado semillas para sembrar' },
  { campo: 'plantas', texto: 'Se han sacado plantas o plantones' },
  { campo: 'sinCosechado', texto: 'Se ha dejado sin cosechar por razones medioambientales' },
  { campo: 'depositadoSuelo', texto: 'Los restos segados se han dejado en el suelo' },
];

/**
 * Todos los campos oficiales de la cosecha (sección Cosecha del cuaderno de la Junta).
 * `productoCosechado` se aplica a todas las DGC elegidas.
 */
export function CosechaFields({
  value,
  onChange,
  productoCosechado,
  onProductoCosechado,
  catalogos,
  loading = false,
}: {
  value: CosechaDatos;
  onChange: (v: CosechaDatos) => void;
  productoCosechado: number | null;
  onProductoCosechado: (v: number | null) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const set = <K extends keyof CosechaDatos>(k: K, v: CosechaDatos[K]) => onChange({ ...value, [k]: v });
  const uno = (n: number | null | undefined) => (n === null || n === undefined ? [] : [n]);

  return (
    <>
      <FormSection icon="basket-outline" title="Qué se ha recogido" hint="Lo que pide el cuaderno oficial de la Junta.">
        <View style={styles.chips}>
          <Chip label="Cosecha o recolección" selected={(value.cosechaSiega ?? 1) === 1} onPress={() => set('cosechaSiega', 1)} />
          <Chip label="Siega" selected={value.cosechaSiega === 0} onPress={() => set('cosechaSiega', 0)} />
        </View>
        <CatalogPicker
          label="Producto cosechado"
          items={opciones(catalogos, 'producto_vegetal', uno(productoCosechado))}
          value={uno(productoCosechado)}
          onChange={(v) => onProductoCosechado(v[0] ?? null)}
          optional
          loading={loading}
        />
        <CampoNumero label="Cantidad cosechada" icon="weight-kilogram" value={value.cantidad} onChange={(n) => set('cantidad', n)} />
        <CatalogPicker
          label="Unidad"
          items={opciones(catalogos, 'unidad', uno(value.unidad))}
          value={uno(value.unidad)}
          onChange={(v) => set('unidad', v[0])}
          optional
          loading={loading}
        />
      </FormSection>

      <FormSection icon="truck-outline" title="Destino">
        <CatalogPicker
          label="Finalidad de la cosecha"
          items={opciones(catalogos, 'finalidad_cosecha', value.finalidades)}
          value={value.finalidades ?? []}
          onChange={(v) => set('finalidades', v.length ? v : undefined)}
          multiple
          optional
          loading={loading}
        />
        <CatalogPicker
          label="Qué se hace con los restos (ramón, hoja…)"
          items={opciones(catalogos, 'destino_resto_vegetal', value.destinosResto)}
          value={value.destinosResto ?? []}
          onChange={(v) => set('destinosResto', v.length ? v : undefined)}
          multiple
          optional
          loading={loading}
        />
      </FormSection>

      <FormSection icon="checkbox-marked-outline" title="Otros datos" hint="Marca solo lo que sea verdad; lo que no marques se envía como «no».">
        <View style={styles.chips}>
          {PREGUNTAS.map((p) => (
            <Chip key={p.campo} label={p.texto} selected={value[p.campo] === true} onPress={() => set(p.campo, value[p.campo] ? undefined : true)} />
          ))}
        </View>
      </FormSection>

      <FormSection icon="tractor-variant" title="Maquinaria" hint="Opcional. Si la pones, la Junta pide todos sus datos.">
        <MaquinariaFields
          value={value.maquinaria ?? []}
          onChange={(v) => set('maquinaria', v.length ? v : undefined)}
          catalogos={catalogos}
          loading={loading}
        />
      </FormSection>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
});
