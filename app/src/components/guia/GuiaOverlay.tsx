import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useGuiaStore } from '@/store/useGuiaStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Hueco = { x: number; y: number; ancho: number; alto: number };

const MARGEN = 6;
const OSCURO = 'rgba(20, 24, 16, 0.55)';

/**
 * Capa de la guía guiada, encima de toda la app. Oscurece todo menos el elemento del
 * paso y explica qué hacer. Nunca bloquea los toques: se puede pulsar, escribir y
 * hacer scroll con la guía abierta.
 */
export function GuiaOverlay(): JSX.Element | null {
  const activa = useGuiaStore((s) => s.activa);
  const paso = useGuiaStore((s) => s.paso);
  const marcas = useGuiaStore((s) => s.marcas);
  const siguiente = useGuiaStore((s) => s.siguiente);
  const salir = useGuiaStore((s) => s.salir);
  const { width, height } = useWindowDimensions();
  const [hueco, setHueco] = useState<Hueco | null>(null);

  const actual = activa?.pasos[paso];
  const proximo = activa?.pasos[paso + 1];
  const medir = actual ? marcas[actual.marca] : undefined;

  // Se vuelve a medir cada poco: así el hueco sigue al elemento si se hace scroll.
  useEffect(() => {
    if (!medir) {
      setHueco(null);
      return;
    }
    let vivo = true;
    const tomar = () => void medir().then((h) => vivo && setHueco(h));
    tomar();
    const t = setInterval(tomar, 300);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [medir]);

  // Un paso «pulsar» se da por hecho cuando su elemento se va y aparece el siguiente.
  useEffect(() => {
    if (actual?.tipo === 'pulsar' && !marcas[actual.marca] && proximo && marcas[proximo.marca]) siguiente();
  }, [actual, proximo, marcas, siguiente]);

  if (!activa || !actual) return null;

  const ultimo = paso === activa.pasos.length - 1;
  const visible = hueco !== null && hueco.y + hueco.alto > 0 && hueco.y < height;
  // Se pide mover la pantalla también si apenas asoma (menos de 80 px a la vista).
  const asoma = hueco ? Math.min(hueco.y + hueco.alto, height) - Math.max(hueco.y, 0) : 0;
  const fuera = hueco !== null && asoma < Math.min(hueco.alto, 80);
  const h = visible
    ? {
        x: Math.max(0, hueco.x - MARGEN),
        y: Math.max(0, hueco.y - MARGEN),
        ancho: Math.min(width, hueco.ancho + MARGEN * 2),
        alto: hueco.alto + MARGEN * 2,
      }
    : null;
  // La burbuja va donde haya sitio: debajo del hueco si está arriba, encima si está abajo.
  const burbujaArriba = h !== null && h.y + h.alto / 2 > height / 2;

  const texto = !medir ? actual.donde : fuera ? `${actual.texto} ${hueco!.y < height / 2 ? 'Sube' : 'Baja'} un poco para verlo.` : actual.texto;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {h ? (
        <>
          <View pointerEvents="none" style={[styles.oscuro, { top: 0, left: 0, right: 0, height: h.y }]} />
          <View pointerEvents="none" style={[styles.oscuro, { top: h.y + h.alto, left: 0, right: 0, bottom: 0 }]} />
          <View pointerEvents="none" style={[styles.oscuro, { top: h.y, left: 0, width: h.x, height: h.alto }]} />
          <View pointerEvents="none" style={[styles.oscuro, { top: h.y, left: h.x + h.ancho, right: 0, height: h.alto }]} />
          <View pointerEvents="none" style={[styles.marco, { top: h.y, left: h.x, width: h.ancho, height: h.alto }]} />
        </>
      ) : null}

      <View
        pointerEvents="box-none"
        style={[
          styles.zonaBurbuja,
          h ? (burbujaArriba ? { bottom: height - h.y + 10 } : { top: h.y + h.alto + 10 }) : { bottom: 24 },
        ]}
      >
        <View style={styles.burbuja}>
          <View style={styles.cabecera}>
            <Text style={styles.contador}>
              {activa.titulo} · paso {paso + 1} de {activa.pasos.length}
            </Text>
            <Pressable onPress={salir} accessibilityRole="button" accessibilityLabel="Salir de la guía" hitSlop={10}>
              <Icon name="close" size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>
          <Text style={styles.texto}>{texto}</Text>
          <View style={styles.acciones}>
            <Pressable onPress={salir} accessibilityRole="button" style={styles.boton}>
              <Text style={styles.botonSecundario}>Salir de la guía</Text>
            </Pressable>
            {actual.tipo === 'mirar' ? (
              <Pressable onPress={siguiente} accessibilityRole="button" style={[styles.boton, styles.botonPrincipal]}>
                <Text style={styles.botonPrincipalTexto}>{ultimo ? 'Terminar' : 'Siguiente'}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  oscuro: { position: 'absolute', backgroundColor: OSCURO },
  marco: { position: 'absolute', borderWidth: 3, borderColor: '#f2c94c', borderRadius: theme.radius.md },
  zonaBurbuja: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  burbuja: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm },
  contador: { ...typography.label, fontSize: 12, color: theme.colors.primary, flex: 1 },
  texto: { ...typography.body, fontSize: 15, lineHeight: 21, color: theme.colors.text },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.sm },
  boton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: theme.radius.pill },
  botonSecundario: { ...typography.label, color: theme.colors.textMuted },
  botonPrincipal: { backgroundColor: theme.colors.primary },
  botonPrincipalTexto: { ...typography.label, color: theme.colors.primaryText },
});
