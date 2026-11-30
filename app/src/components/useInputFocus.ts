import { useState } from 'react';
import { Platform, TextInputProps, ViewStyle } from 'react-native';

import { theme } from '@/theme';

type FocusHandler = NonNullable<TextInputProps['onFocus']>;
type BlurHandler = NonNullable<TextInputProps['onBlur']>;

/**
 * Estado de foco de un campo de texto. En web el navegador dibuja su propio
 * recuadro rectangular dentro del campo redondeado; lo quitamos
 * (`webOutlineReset`) y en su lugar el contenedor marca el foco con el
 * indicador de DESIGN.md: borde `primary` de 2 px (`focusedBorder`).
 * Respeta los onFocus/onBlur que traiga el campo.
 */
export function useInputFocus(onFocus?: FocusHandler, onBlur?: BlurHandler): {
  focused: boolean;
  onFocus: FocusHandler;
  onBlur: BlurHandler;
} {
  const [focused, setFocused] = useState(false);
  return {
    focused,
    onFocus: (e) => {
      setFocused(true);
      onFocus?.(e);
    },
    onBlur: (e) => {
      setFocused(false);
      onBlur?.(e);
    },
  };
}

/**
 * Quita el recuadro de foco del navegador (solo web). Chrome usa
 * `outline-style: auto`, que ignora `outline-width: 0`; hace falta `none`.
 * Los tipos de React Native no incluyen 'none' (solo solid/dotted/dashed),
 * pero react-native-web lo pasa tal cual al CSS.
 */
export const webOutlineReset: ViewStyle =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as ViewStyle) : {};

/**
 * Borde de foco. Pasa de 1 a 2 px, así que resta 1 px al padding horizontal
 * para que el contenido no salte; `basePadding` es el padding normal.
 */
export function focusedBorder(basePadding: number): ViewStyle {
  return {
    borderColor: theme.colors.primary,
    borderWidth: 2,
    paddingHorizontal: basePadding - 1,
  };
}
