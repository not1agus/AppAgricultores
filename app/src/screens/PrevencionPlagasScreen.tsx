import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CatalogPicker } from '@/components/CatalogPicker';
import { opciones } from '@/components/cue/catalogoItems';
import { FormActions } from '@/components/FormActions';
import { FormHeader } from '@/components/FormHeader';
import { FormSection } from '@/components/FormSection';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { type CatalogoItem, catalogosService } from '@/services/catalogos.service';
import { explotacionesService } from '@/services/explotaciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'PrevencionPlagas'>;

/**
 * Gestión integrada de plagas de la campaña: las medidas que el agricultor aplica en el
 * año para prevenir plagas. La Junta la pide una vez al año por explotación, no en cada
 * tratamiento.
 */
export function PrevencionPlagasScreen({ route, navigation }: Props): JSX.Element {
  const { explotacionId } = route.params;
  const anio = new Date().getFullYear();
  const [medidas, setMedidas] = useState<number[]>([]);
  const [catalogo, setCatalogo] = useState<CatalogoItem[]>([]);
  const [esDueno, setEsDueno] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      explotacionesService.getMedidas(explotacionId, anio),
      catalogosService.getCatalogos(['medida_preventiva']),
      explotacionesService.getById(explotacionId),
    ])
      .then(([m, c, e]) => {
        if (cancelado) return;
        setMedidas(m.medidas);
        setCatalogo(c.catalogos.medida_preventiva?.items ?? []);
        setEsDueno(e.esDueno);
      })
      .catch((err: unknown) => !cancelado && setError(err instanceof Error ? err.message : 'No se ha podido cargar.'))
      .finally(() => !cancelado && setCargando(false));
    return () => {
      cancelado = true;
    };
  }, [explotacionId, anio]);

  async function guardar(): Promise<void> {
    setGuardando(true);
    setError(null);
    try {
      await explotacionesService.setMedidas(explotacionId, anio, medidas);
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido guardar.');
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <FormHeader icon="shield-bug-outline" title={`Prevención de plagas ${anio}`} />
        <Text style={styles.explica}>
          Son las cosas que haces durante el año para que las plagas no lleguen o hagan menos daño, sin necesidad de
          tratar: rotar cultivos, usar variedades resistentes, poner trampas, mantener la cubierta vegetal… La Junta
          las pide una vez al año para toda la explotación, no en cada tratamiento.
        </Text>
        <FormSection icon="check-all" title="Medidas que aplicas este año">
          <CatalogPicker
            label="Medidas"
            items={opciones({ medida_preventiva: catalogo }, 'medida_preventiva', medidas)}
            value={medidas}
            onChange={esDueno ? setMedidas : () => undefined}
            multiple
            optional
          />
        </FormSection>
        {esDueno ? (
          <FormActions
            error={error}
            onCancel={() => navigation.goBack()}
            onSubmit={() => void guardar()}
            submitLabel="Guardar"
            submitIcon="content-save-outline"
            submitting={guardando}
          />
        ) : (
          <Text style={styles.aviso}>Solo el dueño de la explotación puede cambiarlas.</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: theme.spacing.xl },
  explica: { ...typography.body, fontSize: 14, color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  aviso: { ...typography.body, color: theme.colors.textMuted, padding: theme.spacing.lg },
});
