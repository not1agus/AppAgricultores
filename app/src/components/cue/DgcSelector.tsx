import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import type { ActividadDgc } from '@/services/actividades.service';
import { type Dgc, type Parcela, parcelasService } from '@/services/parcelas.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

const clave = (d: Dgc) => (d.cultivo === null ? null : `${d.cultivo}:${d.variedad ?? ''}`);

/** Texto escrito → hectáreas (acepta coma decimal); null si está vacío. NaN si no es un número. */
function leerHa(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

function errorSuperficie(texto: string, max: number | null): string | undefined {
  const ha = leerHa(texto);
  if (ha === null) return undefined;
  if (Number.isNaN(ha) || ha <= 0) return 'Escribe las hectáreas, con hasta dos decimales (ej. 1,5).';
  if (max !== null && ha > max) return `No puede pasar de la superficie del recinto (${max.toLocaleString('es-ES')} ha).`;
  return undefined;
}

function etiqueta(d: Dgc): string {
  const codigo = d.codigoDgc ?? `nueva ${d.codigoDgcAjena ?? ''}`;
  return d.superficieHa !== null ? `Recinto ${codigo} · ${d.superficieHa.toLocaleString('es-ES')} ha` : `Recinto ${codigo}`;
}

/**
 * Elige las DGC (de una o varias parcelas de la finca) sobre las que se hizo la
 * actividad. Si al abrirlo no hay ninguna elegida, propone las de la parcela principal.
 * Las DGC de cultivos o variedades distintas se envían a la Junta como anotaciones
 * separadas: se avisa de cuántas.
 */
export function DgcSelector({
  parcelas,
  parcelaPrincipalId,
  value,
  onChange,
  disabled = false,
  onCargadas,
}: {
  parcelas: Parcela[];
  parcelaPrincipalId: string | null;
  value: ActividadDgc[];
  onChange: (v: ActividadDgc[]) => void;
  disabled?: boolean;
  /** Al cargar: de qué parcela es cada DGC (vacío si ninguna parcela tiene DGC). */
  onCargadas?: (parcelaDeDgc: Record<string, string>) => void;
}): JSX.Element {
  const [porParcela, setPorParcela] = useState<Map<string, Dgc[]> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ids = useMemo(() => parcelas.map((p) => p.id).join(','), [parcelas]);

  useEffect(() => {
    let cancelado = false;
    Promise.all(parcelas.map(async (p) => [p.id, await parcelasService.listDgcs(p.id)] as const))
      .then((lista) => {
        if (cancelado) return;
        setPorParcela(new Map(lista));
        onCargadas?.(Object.fromEntries(lista.flatMap(([parcelaId, dgcs]) => dgcs.map((d) => [d.id, parcelaId]))));
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(e instanceof Error ? e.message : 'No se pudieron cargar los recintos de la Junta');
      });
    return () => {
      cancelado = true;
    };
    // `ids` resume la lista de parcelas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  // Lo ya guardado o tocado por el usuario no se sustituye solo.
  const aMano = useRef(value.length > 0);
  const ultimaPrincipal = useRef<string | null>(null);

  // Al cargar o al cambiar la parcela principal, propone sus DGC (si el usuario no ha
  // elegido a mano): así, corregir la parcela no deja elegidas las DGC de la anterior.
  useEffect(() => {
    if (!porParcela || !parcelaPrincipalId) return;
    const cambio = ultimaPrincipal.current !== parcelaPrincipalId;
    ultimaPrincipal.current = parcelaPrincipalId;
    if (!cambio || (aMano.current && value.length > 0)) return;
    onChange((porParcela.get(parcelaPrincipalId) ?? []).map((d) => ({ dgcId: d.id })));
    // Solo al cargar o cambiar de parcela principal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porParcela, parcelaPrincipalId]);

  // Lo que se va escribiendo en cada superficie (para poder teclear "1," sin que se borre).
  const [textos, setTextos] = useState<Record<string, string>>(() =>
    Object.fromEntries(value.filter((v) => v.superficieHa).map((v) => [v.dgcId, String(v.superficieHa).replace('.', ',')])),
  );

  // Al editar, la actividad puede llegar después de montar el selector: rellena lo guardado.
  useEffect(() => {
    const faltan = value.filter((v) => v.superficieHa && textos[v.dgcId] === undefined);
    if (faltan.length === 0) return;
    setTextos((t) => ({
      ...t,
      ...Object.fromEntries(faltan.map((v) => [v.dgcId, String(v.superficieHa).replace('.', ',')])),
    }));
    // Solo cuando cambian las DGC elegidas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function cambiarSuperficie(dgcId: string, texto: string): void {
    setTextos((t) => ({ ...t, [dgcId]: texto }));
    const ha = leerHa(texto);
    onChange(value.map((v) => (v.dgcId === dgcId ? { ...v, superficieHa: ha !== null && !Number.isNaN(ha) && ha > 0 ? ha : null } : v)));
  }

  const elegidas = new Set(value.map((v) => v.dgcId));
  const todas = useMemo(() => [...(porParcela?.values() ?? [])].flat(), [porParcela]);
  const grupos = new Set(todas.filter((d) => elegidas.has(d.id)).map(clave).filter(Boolean));

  function alternar(d: Dgc): void {
    if (disabled) return;
    aMano.current = true;
    onChange(elegidas.has(d.id) ? value.filter((v) => v.dgcId !== d.id) : [...value, { dgcId: d.id }]);
  }

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!porParcela) return <ActivityIndicator color={theme.colors.primary} />;
  if (todas.length === 0) {
    return (
      <Text style={styles.aviso}>
        Ninguna parcela de esta finca tiene DGC. Añádelas en Editar parcela para poder enviar esta anotación a la Junta.
      </Text>
    );
  }

  return (
    <View>
      {parcelas
        .filter((p) => (porParcela.get(p.id) ?? []).length > 0)
        .map((p) => (
          <View key={p.id} style={styles.parcela}>
            <Text style={styles.nombre}>{p.name}</Text>
            <View style={styles.chips}>
              {(porParcela.get(p.id) ?? []).map((d) => (
                <Chip key={d.id} label={etiqueta(d)} icon="vector-square" selected={elegidas.has(d.id)} onPress={() => alternar(d)} />
              ))}
            </View>
          </View>
        ))}
      {todas
        .filter((d) => elegidas.has(d.id))
        .map((d) => {
          const texto = textos[d.id] ?? '';
          return (
            <TextField
              key={`sup-${d.id}`}
              label={`Superficie tratada en el recinto ${d.codigoDgc ?? d.codigoDgcAjena ?? ''} (ha)`}
              icon="ruler-square"
              value={texto}
              onChangeText={(t) => cambiarSuperficie(d.id, t)}
              keyboardType="decimal-pad"
              editable={!disabled}
              placeholder={d.superficieHa !== null ? `Toda: ${d.superficieHa.toLocaleString('es-ES')} ha` : 'Todo el recinto'}
              errorText={errorSuperficie(texto, d.superficieHa)}
            />
          );
        })}
      {value.length > 0 ? (
        <Text style={styles.aviso}>
          Déjala vacía si trataste el recinto entero. Si solo trataste una parte, pon esas hectáreas: la Junta no acepta
          más de lo que tiene declarado.
        </Text>
      ) : null}
      {value.length === 0 ? <Text style={styles.error}>Elige al menos un recinto.</Text> : null}
      {grupos.size > 1 ? (
        <Text style={styles.aviso}>
          Hay DGC de cultivos o variedades distintas: se enviará a la Junta como {grupos.size} anotaciones.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  parcela: { marginBottom: theme.spacing.md },
  nombre: { ...typography.body, color: theme.colors.text, fontWeight: '600', marginBottom: theme.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  aviso: { ...typography.body, color: theme.colors.textMuted, marginTop: theme.spacing.sm },
  error: { ...typography.body, color: theme.colors.danger, marginTop: theme.spacing.sm },
});
