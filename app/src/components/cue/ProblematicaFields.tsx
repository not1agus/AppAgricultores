import { CatalogPicker } from '@/components/CatalogPicker';
import { type Catalogos, opciones } from '@/components/cue/catalogoItems';
import type { Problematica } from '@/services/cue.service';

const CAMPOS: { campo: keyof Problematica; catalogo: string; label: string }[] = [
  { campo: 'plagas', catalogo: 'plaga', label: 'Plagas (artrópodos y gasterópodos)' },
  { campo: 'enfermedades', catalogo: 'enfermedad', label: 'Enfermedades' },
  { campo: 'malasHierbas', catalogo: 'mala_hierba', label: 'Malas hierbas' },
  { campo: 'reguladores', catalogo: 'regulador', label: 'Reguladores, rodenticidas y otros' },
];

/** Problemática fitosanitaria: al menos una en cualquiera de los cuatro catálogos. */
export function ProblematicaFields({
  value,
  onChange,
  catalogos,
  loading = false,
}: {
  value: Problematica;
  onChange: (v: Problematica) => void;
  catalogos: Catalogos;
  loading?: boolean;
}): JSX.Element {
  return (
    <>
      {CAMPOS.map(({ campo, catalogo, label }) => (
        <CatalogPicker
          key={campo}
          label={label}
          items={opciones(catalogos, catalogo, value[campo])}
          value={value[campo] ?? []}
          onChange={(v) => onChange({ ...value, [campo]: v })}
          multiple
          optional
          loading={loading}
        />
      ))}
    </>
  );
}
