import { StyleSheet, View } from 'react-native';

import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { PROVINCIAS_INE } from '@/components/cue/provinciasIne';
import { FormSection } from '@/components/FormSection';
import { TextField } from '@/components/TextField';
import type { Comprador, VentaDatos } from '@/services/cue.service';
import { theme } from '@/theme';

const PROVINCIAS = PROVINCIAS_INE.map((p) => ({ codigo: Number(p.codigo), descripcion: p.nombre, vigente: true }));

/** Todos los campos oficiales de la venta (sección ComercializacionVD del cuaderno de la Junta). */
export function VentaFields({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: VentaDatos;
  onChange: (v: VentaDatos) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const set = <K extends keyof VentaDatos>(k: K, v: VentaDatos[K]) => onChange({ ...value, [k]: v });
  const c = value.comprador ?? {};
  const comprador = (p: Partial<Comprador>) => {
    const nuevo = Object.fromEntries(Object.entries({ ...c, ...p }).filter(([, v]) => v !== undefined && v !== ''));
    set('comprador', Object.keys(nuevo).length ? (nuevo as Comprador) : undefined);
  };
  // Sin recortar espacios al escribir: si no, no se podría teclear «Almazara San José».
  const texto = (t: string, max: number) => t.slice(0, max) || undefined;
  const uno = (n: number | undefined) => (n === undefined ? [] : [n]);

  return (
    <>
      <FormSection icon="cash-register" title="Venta" hint="Lo que pide el cuaderno oficial de la Junta.">
        <View style={styles.chips}>
          <Chip label="Entrega a almazara o cooperativa" selected={(value.tipoVenta ?? 1) === 1} onPress={() => set('tipoVenta', 1)} />
          <Chip label="Venta directa" selected={value.tipoVenta === 0} onPress={() => set('tipoVenta', 0)} />
        </View>
        <CatalogPicker
          label="Producto vendido"
          items={opciones(catalogos, 'producto_vegetal', uno(value.productoVegetal))}
          value={uno(value.productoVegetal)}
          onChange={(v) => set('productoVegetal', v[0])}
          loading={loading}
        />
        <CampoNumero label="Cantidad vendida" icon="weight-kilogram" value={value.cantidad} onChange={(n) => set('cantidad', n)} />
        <CatalogPicker
          label="Unidad"
          items={opciones(catalogos, 'unidad', uno(value.unidad))}
          value={uno(value.unidad)}
          onChange={(v) => set('unidad', v[0])}
          loading={loading}
        />
        <TextField label="Nº de factura, albarán o ticket" icon="receipt" value={value.numFactura ?? ''} onChangeText={(t) => set('numFactura', texto(t, 50))} />
        <TextField label="Nº de lote (opcional)" icon="tag-outline" value={value.numLote ?? ''} onChangeText={(t) => set('numLote', texto(t, 50))} />
        <TextField
          label="Nº de registro digital del comprador (opcional)"
          icon="identifier"
          value={value.numRegDigital ?? ''}
          onChangeText={(t) => set('numRegDigital', texto(t, 50))}
        />
      </FormSection>

      <FormSection icon="store-outline" title="Comprador" hint="La almazara o quien compra. Basta con el nombre o la razón social; lo demás es opcional.">
        <TextField label="Razón social (empresa)" icon="domain" value={c.razonSocial ?? ''} onChangeText={(t) => comprador({ razonSocial: texto(t, 150) })} />
        <TextField label="Nombre (si es una persona)" icon="account-outline" value={c.nombre ?? ''} onChangeText={(t) => comprador({ nombre: texto(t, 150) })} />
        <TextField label="Primer apellido" value={c.primerApellido ?? ''} onChangeText={(t) => comprador({ primerApellido: texto(t, 50) })} />
        <TextField label="Segundo apellido" value={c.segundoApellido ?? ''} onChangeText={(t) => comprador({ segundoApellido: texto(t, 50) })} />
        <TextField
          label="NIF o CIF"
          icon="card-account-details-outline"
          value={c.nif ?? ''}
          onChangeText={(t) => comprador({ nif: texto(t.toUpperCase(), 14) })}
          autoCapitalize="characters"
        />
        <TextField label="Dirección" icon="map-marker-outline" value={c.direccion ?? ''} onChangeText={(t) => comprador({ direccion: texto(t, 150) })} />
        <CatalogPicker
          label="Provincia"
          items={PROVINCIAS}
          value={c.provincia ? [Number(c.provincia)] : []}
          onChange={(v) => comprador({ provincia: v[0] !== undefined ? String(v[0]).padStart(2, '0') : undefined })}
          optional
        />
        <TextField
          label="Municipio (código INE de 3 cifras)"
          value={c.municipio ?? ''}
          onChangeText={(t) => comprador({ municipio: texto(t.replace(/\D/g, ''), 3) })}
          keyboardType="number-pad"
        />
        <TextField label="Código postal" value={c.cp ?? ''} onChangeText={(t) => comprador({ cp: texto(t.replace(/\D/g, ''), 5) })} keyboardType="number-pad" />
        <TextField label="País (código)" value={c.pais ?? ''} onChangeText={(t) => comprador({ pais: texto(t, 4) })} autoCapitalize="characters" />
      </FormSection>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
});
