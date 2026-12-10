import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CatalogPicker } from '@/components/CatalogPicker';
import { Chip } from '@/components/Chip';
import { CampoNumero } from '@/components/cue/CampoNumero';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import { TextField } from '@/components/TextField';
import { type ProductoFito, TIPO_PRODUCTO_EXCEPCIONAL } from '@/services/cue.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const NUEVO: ProductoFito = { tipoProducto: 1, unidad: 0 };

/** Con "Por cantidad" la Junta solo admite L, kg, uds., difusores, tabletas o trampas (regla R-TratamFito-90). */
const UNIDADES_CANTIDAD = [4, 5, 11, 25, 26, 27];

/**
 * Productos aplicados. De cada uno: tipo, número de registro, dosis O cantidad (nunca
 * las dos), unidad y, en autorizaciones excepcionales, la materia activa.
 */
export function ProductosFitoFields({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: ProductoFito[];
  onChange: (v: ProductoFito[]) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const cambiar = (i: number, p: ProductoFito) => onChange(value.map((x, j) => (j === i ? p : x)));
  const quitar = (i: number) => onChange(value.filter((_, j) => j !== i));

  return (
    <View>
      {value.map((p, i) => {
        const porDosis = p.dosis !== undefined;
        return (
          <View key={i} style={styles.producto}>
            <Text style={styles.titulo}>Producto {i + 1}</Text>
            <CatalogPicker
              label="Tipo de producto"
              items={opciones(catalogos, 'tipo_producto', [p.tipoProducto])}
              value={[p.tipoProducto]}
              onChange={(v) => cambiar(i, { ...p, tipoProducto: v[0] ?? 1 })}
              loading={loading}
            />
            <TextField
              label="Nombre comercial (opcional)"
              icon="tag-outline"
              value={p.nombreComercial ?? ''}
              onChangeText={(t) => cambiar(i, { ...p, nombreComercial: t.trim() ? t : undefined })}
              placeholder="El que figura en la etiqueta"
            />
            <TextField
              label="Número de registro"
              icon="identifier"
              value={p.numRegistro ?? ''}
              onChangeText={(t) => cambiar(i, { ...p, numRegistro: t.trim() ? t : undefined })}
              autoCapitalize="characters"
              placeholder="Ej. ES-00123"
            />
            {p.tipoProducto === TIPO_PRODUCTO_EXCEPCIONAL ? (
              <TextField
                label="Materia activa (códigos, separados por comas)"
                icon="flask-outline"
                value={(p.materiasActivas ?? []).join(', ')}
                onChangeText={(t) =>
                  cambiar(i, {
                    ...p,
                    materiasActivas: t
                      .split(',')
                      .map((x) => Number(x.trim()))
                      .filter((n) => Number.isInteger(n) && n > 0),
                  })
                }
                keyboardType="numbers-and-punctuation"
              />
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="Por cantidad"
                selected={!porDosis}
                onPress={() => cambiar(i, { ...p, cantidad: p.dosis ?? p.cantidad, dosis: undefined })}
              />
              <Chip
                label="Por dosis"
                selected={porDosis}
                onPress={() => cambiar(i, { ...p, dosis: p.cantidad ?? p.dosis ?? 0, cantidad: undefined })}
              />
            </View>
            <Text style={styles.ayuda}>
              Dosis: por hectárea o por hectolitro, como en la etiqueta (L/ha, kg/ha). Cantidad: lo que gastaste en total (litros, kilos).
            </Text>
            <CampoNumero
              label={porDosis ? 'Dosis' : 'Cantidad aplicada'}
              icon="beaker-outline"
              value={porDosis ? p.dosis : p.cantidad}
              onChange={(n) => cambiar(i, porDosis ? { ...p, dosis: n } : { ...p, cantidad: n })}
            />
            <CatalogPicker
              label="Unidad"
              items={opciones(catalogos, 'unidad', [p.unidad]).filter(
                (u) => porDosis || UNIDADES_CANTIDAD.includes(u.codigo) || u.codigo === p.unidad,
              )}
              value={p.unidad ? [p.unidad] : []}
              onChange={(v) => cambiar(i, { ...p, unidad: v[0] ?? 0 })}
              loading={loading}
            />
            <CampoNumero
              label="Plazo de seguridad (días)"
              icon="calendar-clock"
              value={p.plazoSeguridadDias}
              onChange={(n) => cambiar(i, { ...p, plazoSeguridadDias: n })}
              entero
            />
            <Text style={styles.ayuda}>Viene en la etiqueta. Con él te avisamos de cuándo puedes recoger.</Text>
            <Button title="Quitar producto" icon="trash-can-outline" variant="ghost" onPress={() => quitar(i)} />
          </View>
        );
      })}
      <Button title="Añadir producto" icon="plus" variant="secondary" onPress={() => onChange([...value, { ...NUEVO }])} />
    </View>
  );
}

const styles = StyleSheet.create({
  producto: { marginBottom: theme.spacing.lg },
  titulo: { ...typography.body, fontWeight: '600', color: theme.colors.text, marginBottom: theme.spacing.sm },
  chips: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  ayuda: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginTop: -theme.spacing.xs, marginBottom: theme.spacing.sm },
});
