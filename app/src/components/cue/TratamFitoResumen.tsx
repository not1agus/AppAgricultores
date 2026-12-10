import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { InfoRow } from '@/components/InfoRow';
import { type CatalogoItem, catalogosService } from '@/services/catalogos.service';
import { CATALOGOS_TRATAMIENTO, type TratamFitoDatos } from '@/services/cue.service';

type Nombres = Record<string, CatalogoItem[]>;

const nombre = (n: Nombres, catalogo: string, codigo: number): string =>
  n[catalogo]?.find((i) => i.codigo === codigo)?.descripcion ?? String(codigo);

const numero = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 3 });

/**
 * Lo principal de un tratamiento guardado con el formulario del cuaderno: productos,
 * problema, justificación y aplicadores, con los nombres de los catálogos.
 */
export function TratamFitoResumen({ datos, style }: { datos: TratamFitoDatos; style?: object }): JSX.Element {
  const [n, setN] = useState<Nombres>({});

  useEffect(() => {
    let cancelado = false;
    catalogosService
      .getCatalogos(CATALOGOS_TRATAMIENTO)
      .then((r) => !cancelado && setN(Object.fromEntries(Object.entries(r.catalogos).map(([k, v]) => [k, v.items]))))
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, []);

  const p = datos.problematica ?? {};
  const problemas = [
    ...(p.plagas ?? []).map((c) => nombre(n, 'plaga', c)),
    ...(p.enfermedades ?? []).map((c) => nombre(n, 'enfermedad', c)),
    ...(p.malasHierbas ?? []).map((c) => nombre(n, 'mala_hierba', c)),
    ...(p.reguladores ?? []).map((c) => nombre(n, 'regulador', c)),
  ];

  return (
    <View style={style}>
      {(datos.productos ?? []).map((pr, i) => {
        const valor = pr.dosis ?? pr.cantidad;
        const etiqueta = (datos.productos?.length ?? 0) > 1 ? ` ${i + 1}` : '';
        return (
          <View key={i}>
            <InfoRow
              label={`Producto${etiqueta}`}
              value={[pr.nombreComercial, pr.numRegistro ? `Nº ${pr.numRegistro}` : null].filter(Boolean).join(' · ') || nombre(n, 'tipo_producto', pr.tipoProducto)}
            />
            {valor !== undefined ? (
              <InfoRow label={pr.dosis !== undefined ? 'Dosis' : 'Cantidad'} value={`${numero(valor)} ${nombre(n, 'unidad', pr.unidad)}`} />
            ) : null}
            {pr.plazoSeguridadDias !== undefined ? (
              <InfoRow label="Plazo de seguridad" value={`${pr.plazoSeguridadDias} ${pr.plazoSeguridadDias === 1 ? 'día' : 'días'}`} />
            ) : null}
          </View>
        );
      })}
      {problemas.length ? <InfoRow label="Problema" value={problemas.join(', ')} /> : null}
      {datos.justificaciones?.length ? (
        <InfoRow label="Justificación" value={datos.justificaciones.map((c) => nombre(n, 'justificacion', c)).join(', ')} />
      ) : null}
      {(datos.aplicadores ?? []).map((a, i) => (
        <InfoRow
          key={i}
          label={(datos.aplicadores?.length ?? 0) > 1 ? `Aplicador ${i + 1}` : 'Aplicador'}
          value={[
            `ROPO ${a.numRopo}`,
            a.equipo.aplicacionManual ? 'manual' : 'con maquinaria',
            a.equipo.idEquipoAplicador ?? (a.equipo.numRoma ? `ROMA ${a.equipo.numRoma}` : a.equipo.numReganip ? `REGANIP ${a.equipo.numReganip}` : null),
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
      {datos.eficacia !== undefined ? <InfoRow label="Eficacia" value={nombre(n, 'eficacia', datos.eficacia)} /> : null}
    </View>
  );
}
