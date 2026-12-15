import { useIsFocused } from '@react-navigation/native';
import { type ReactNode, useEffect, useRef } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useGuiaStore } from '@/store/useGuiaStore';

/**
 * Marca un elemento para que una guía guiada lo pueda señalar. No cambia cómo se ve
 * ni cómo se pulsa lo que envuelve.
 */
export function PuntoGuia({ id, children, style }: { id: string; children: ReactNode; style?: ViewStyle }): JSX.Element {
  const ref = useRef<View>(null);
  const registrar = useGuiaStore((s) => s.registrar);
  // Las pantallas de atrás siguen montadas en la pila: solo cuenta la que está delante.
  const delante = useIsFocused();

  useEffect(() => {
    if (!delante) return undefined;
    return registrar(
      id,
      () =>
        new Promise((resolve) => {
          const v = ref.current;
          if (!v) return resolve(null);
          v.measureInWindow((x, y, ancho, alto) => resolve(ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null));
        }),
    );
  }, [id, registrar, delante]);

  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
