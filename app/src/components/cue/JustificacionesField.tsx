import { CatalogPicker } from '@/components/CatalogPicker';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';

/** Justificación de la actuación: al menos una. */
export function JustificacionesField({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: number[];
  onChange: (v: number[]) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  return (
    <CatalogPicker
      label="Por qué se trata"
      items={opciones(catalogos, 'justificacion', value)}
      value={value}
      onChange={onChange}
      multiple
      loading={loading}
    />
  );
}
