import { create } from 'zustand';

import { GUIAS_GUIADAS, type GuiaGuiada } from '@/components/guia/guiasGuiadas';

/** Mide dónde está un elemento en la ventana; null si no se puede medir. */
export type Medidor = () => Promise<{ x: number; y: number; ancho: number; alto: number } | null>;

interface GuiaState {
  activa: GuiaGuiada | null;
  paso: number;
  /** Elementos marcados que hay ahora en pantalla (el primero de cada id). */
  marcas: Record<string, Medidor>;
  iniciar: (id: string) => void;
  siguiente: () => void;
  salir: () => void;
  registrar: (id: string, medir: Medidor) => () => void;
}

export const useGuiaStore = create<GuiaState>((set, get) => ({
  activa: null,
  paso: 0,
  marcas: {},

  iniciar(id) {
    const guia = GUIAS_GUIADAS.find((g) => g.id === id) ?? null;
    set({ activa: guia, paso: 0 });
  },

  siguiente() {
    const { activa, paso } = get();
    if (!activa) return;
    if (paso + 1 >= activa.pasos.length) set({ activa: null, paso: 0 });
    else set({ paso: paso + 1 });
  },

  salir() {
    set({ activa: null, paso: 0 });
  },

  registrar(id, medir) {
    // Si ya hay uno con ese id (p. ej. varias tarjetas de finca), se queda el primero.
    if (get().marcas[id]) return () => undefined;
    set((s) => ({ marcas: { ...s.marcas, [id]: medir } }));
    return () =>
      set((s) => {
        if (s.marcas[id] !== medir) return s;
        const { [id]: _quitada, ...resto } = s.marcas;
        return { marcas: resto };
      });
  },
}));
