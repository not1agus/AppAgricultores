import { useEffect, useRef } from 'react';
import { Animated, type DimensionValue, StyleSheet, View, type ViewStyle } from 'react-native';

import { Screen } from '@/components/Screen';
import { theme } from '@/theme';

/**
 * Esqueletos de carga: cajas grises con la forma de lo que va a salir, que laten
 * despacio. Sustituyen a los iconos girando, que repartidos por la pantalla se veían
 * feos y no decían qué estaba cargando.
 */

/** Un solo latido para todas las cajas a la vez (si no, cada una late a su ritmo). */
const latido = new Animated.Value(0.55);
let usuarios = 0;
let animacion: Animated.CompositeAnimation | null = null;

function usarLatido(): Animated.Value {
  useEffect(() => {
    usuarios += 1;
    if (!animacion) {
      animacion = Animated.loop(
        Animated.sequence([
          Animated.timing(latido, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(latido, { toValue: 0.55, duration: 700, useNativeDriver: true }),
        ]),
      );
      animacion.start();
    }
    return () => {
      usuarios -= 1;
      if (usuarios === 0 && animacion) {
        animacion.stop();
        animacion = null;
      }
    };
  }, []);
  return latido;
}

export function Bloque({
  alto = 14,
  ancho = '100%',
  radio = theme.radius.md,
  style,
}: {
  alto?: number;
  ancho?: DimensionValue;
  radio?: number;
  style?: ViewStyle;
}): JSX.Element {
  const opacity = usarLatido();
  return <Animated.View style={[{ height: alto, width: ancho, borderRadius: radio, backgroundColor: GRIS, opacity }, style]} />;
}

/** Una tarjeta de lista: icono redondo y dos líneas de texto. */
export function TarjetaCargando(): JSX.Element {
  return (
    <View style={styles.tarjeta}>
      <Bloque alto={40} ancho={40} radio={20} />
      <View style={styles.lineas}>
        <Bloque alto={14} ancho="65%" />
        <Bloque alto={12} ancho="40%" />
      </View>
    </View>
  );
}

/** Pantalla entera cargando, con la forma de una lista, una ficha o el inicio. */
export function PantallaCargando({ forma = 'lista' }: { forma?: 'lista' | 'ficha' | 'inicio' }): JSX.Element {
  return (
    <Screen>
      <View style={styles.pantalla} accessibilityLabel="Cargando" accessibilityRole="progressbar">
        {forma === 'lista' ? (
          <>
            <Bloque alto={28} ancho="55%" style={styles.titulo} />
            {[0, 1, 2, 3, 4].map((i) => (
              <TarjetaCargando key={i} />
            ))}
          </>
        ) : forma === 'ficha' ? (
          <>
            <Bloque alto={160} radio={theme.radius.lg} />
            <Bloque alto={22} ancho="50%" style={styles.titulo} />
            <Bloque alto={70} />
            <Bloque alto={22} ancho="40%" style={styles.titulo} />
            <TarjetaCargando />
            <TarjetaCargando />
          </>
        ) : (
          <>
            <Bloque alto={130} radio={theme.radius.lg} />
            <View style={styles.fila}>
              <Bloque alto={90} ancho="48%" />
              <Bloque alto={90} ancho="48%" />
            </View>
            <View style={styles.fila}>
              <Bloque alto={90} ancho="48%" />
              <Bloque alto={90} ancho="48%" />
            </View>
            <TarjetaCargando />
          </>
        )}
      </View>
    </Screen>
  );
}

const GRIS = '#e4e6dc';

const styles = StyleSheet.create({
  pantalla: { gap: theme.spacing.md, paddingTop: theme.spacing.md },
  titulo: { marginTop: theme.spacing.sm },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  lineas: { flex: 1, gap: theme.spacing.sm },
  fila: { flexDirection: 'row', justifyContent: 'space-between' },
});
