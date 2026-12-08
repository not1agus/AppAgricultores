import type { IconName } from '@/components/IconCircle';
import type { ActividadType } from '@/services/actividades.service';

/** Icono por tipo de labor; el mismo en todas las pantallas. */
export const ACTIVIDAD_ICONS: Record<ActividadType, IconName> = {
  tratamiento_fitosanitario: 'spray',
  riego: 'water',
  poda: 'content-cut',
  cosecha: 'basket',
  abonado: 'sack',
  siembra: 'seed',
  laboreo: 'tractor',
  otro: 'clipboard-text-outline',
  cubierta: 'grass',
  pastoreo: 'sheep',
  analitica: 'flask-outline',
  plan_abonado: 'clipboard-list-outline',
  energia: 'lightning-bolt-outline',
  actividad_agraria: 'tractor-variant',
  postcosecha: 'package-variant',
  tratamiento_edificacion: 'warehouse',
  semilla_tratada: 'seed-outline',
  venta: 'cash-register',
};
