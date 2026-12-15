import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { InfoRow } from '@/components/InfoRow';
import { type CatalogoItem, catalogosService } from '@/services/catalogos.service';
import { type CosechaDatos, type VentaDatos, catalogosDeTipo } from '@/services/cue.service';
import { fmtDate } from '@/utils/date';

type Nombres = Record<string, CatalogoItem[]>;

const nombre = (n: Nombres, catalogo: string, codigo: number): string =>
  n[catalogo]?.find((i) => i.codigo === codigo)?.descripcion ?? String(codigo);

const numero = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });

/** Lo principal de una cosecha o una venta guardadas con el formulario del cuaderno. */
export function CosechaVentaResumen({
  tipo,
  datos,
  style,
}: {
  tipo: 'cosecha' | 'venta';
  datos: CosechaDatos | VentaDatos;
  style?: object;
}): JSX.Element {
  const [n, setN] = useState<Nombres>({});

  useEffect(() => {
    let cancelado = false;
    catalogosService
      .getCatalogos(catalogosDeTipo(tipo))
      .then((r) => !cancelado && setN(Object.fromEntries(Object.entries(r.catalogos).map(([k, v]) => [k, v.items]))))
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [tipo]);

  const cantidad =
    datos.cantidad !== undefined ? `${numero(datos.cantidad)}${datos.unidad !== undefined ? ` ${nombre(n, 'unidad', datos.unidad)}` : ''}` : null;

  if (tipo === 'cosecha') {
    const c = datos as CosechaDatos;
    return (
      <View style={style}>
        <InfoRow label="Tipo" value={c.cosechaSiega === 0 ? 'Siega' : 'Cosecha o recolección'} />
        {c.fechaFin ? <InfoRow label="Hasta" value={fmtDate(c.fechaFin)} /> : null}
        {cantidad ? <InfoRow label="Cantidad" value={cantidad} /> : null}
        {c.finalidades?.length ? <InfoRow label="Finalidad" value={c.finalidades.map((f) => nombre(n, 'finalidad_cosecha', f)).join(', ')} /> : null}
        {c.destinosResto?.length ? (
          <InfoRow label="Restos" value={c.destinosResto.map((f) => nombre(n, 'destino_resto_vegetal', f)).join(', ')} />
        ) : null}
        {c.maquinaria?.length ? <InfoRow label="Maquinaria" value={`${c.maquinaria.length} máquina${c.maquinaria.length === 1 ? '' : 's'}`} /> : null}
      </View>
    );
  }
  const v = datos as VentaDatos;
  const comprador = v.comprador?.razonSocial ?? [v.comprador?.nombre, v.comprador?.primerApellido].filter(Boolean).join(' ');
  return (
    <View style={style}>
      <InfoRow label="Tipo" value={v.tipoVenta === 0 ? 'Venta directa' : 'Entrega a almazara o cooperativa'} />
      {v.productoVegetal !== undefined ? <InfoRow label="Producto" value={nombre(n, 'producto_vegetal', v.productoVegetal)} /> : null}
      {cantidad ? <InfoRow label="Cantidad" value={cantidad} /> : null}
      {comprador ? <InfoRow label="Comprador" value={comprador} /> : null}
      {v.numFactura ? <InfoRow label="Factura o albarán" value={v.numFactura} /> : null}
    </View>
  );
}
