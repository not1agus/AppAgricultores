import { CatalogPicker } from '@/components/CatalogPicker';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';

/** Eficacia del tratamiento (un código). */
export function EficaciaField({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  const elegidos = value === null ? [] : [value];
  return (
    <CatalogPicker
      label="Eficacia"
      items={opciones(catalogos, 'eficacia', elegidos)}
      value={elegidos}
      onChange={(v) => onChange(v[0] ?? null)}
      loading={loading}
    />
  );
}
