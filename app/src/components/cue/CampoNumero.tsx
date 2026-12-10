import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';

import { TextField } from '@/components/TextField';
import { leerNumero, numeroATexto } from '@/utils/numero';

type Props = Omit<ComponentProps<typeof TextField>, 'value' | 'onChangeText' | 'onChange'> & {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  /** Redondea hacia abajo a entero. */
  entero?: boolean;
};

/**
 * Campo numérico que acepta coma decimal. Guarda el texto mientras se escribe
 * ("1," se queda como está) y solo pasa el número al formulario.
 */
export function CampoNumero({ value, onChange, entero = false, ...rest }: Props): JSX.Element {
  const [texto, setTexto] = useState(numeroATexto(value));

  // Si el valor cambia desde fuera (otro control, datos cargados), se refleja.
  useEffect(() => {
    const actual = leerNumero(texto) ?? undefined;
    if (actual !== value) setTexto(numeroATexto(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <TextField
      {...rest}
      value={texto}
      keyboardType={entero ? 'number-pad' : 'decimal-pad'}
      onChangeText={(t) => {
        setTexto(t);
        const n = leerNumero(t);
        onChange(n === null ? undefined : entero ? Math.trunc(n) : n);
      }}
    />
  );
}
