import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CORREO_SOPORTE, GUIAS, type Guia, PLAN_B } from '@/components/ayuda/guias';
import { GUIAS_GUIADAS } from '@/components/guia/guiasGuiadas';
import { IconCircle } from '@/components/IconCircle';
import { ListRow } from '@/components/ListRow';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import type { MainStackParamList } from '@/navigation/types';
import { useGuiaStore } from '@/store/useGuiaStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'Ayuda'>;

function escribirnos(asunto: string): void {
  void Linking.openURL(`mailto:${CORREO_SOPORTE}?subject=${encodeURIComponent(asunto)}`);
}

function GuiaPlegable({
  guia,
  abierta,
  onToggle,
  onHazloConmigo,
}: {
  guia: Guia;
  abierta: boolean;
  onToggle: () => void;
  /** Si la guía tiene versión guiada, la arranca. */
  onHazloConmigo?: () => void;
}): JSX.Element {
  return (
    <View style={styles.guia}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: abierta }} style={styles.cabecera}>
        <IconCircle name={guia.icono} size={36} />
        <Text style={[styles.titulo, styles.flex]}>{guia.titulo}</Text>
        <Icon name={abierta ? 'chevron-up' : 'chevron-down'} size={22} color={theme.colors.textMuted} />
      </Pressable>
      {abierta ? (
        <View style={styles.pasos}>
          {onHazloConmigo ? (
            <PillButton
              icon="gesture-tap"
              label="Hazlo conmigo"
              variant="primary"
              onPress={onHazloConmigo}
              style={styles.hazlo}
            />
          ) : null}
          {guia.pasos.map((p, i) => (
            <View key={i} style={styles.paso}>
              <Text style={styles.numero}>{i + 1}</Text>
              <Text style={[styles.textoPaso, styles.flex]}>{p}</Text>
            </View>
          ))}
          {guia.nota ? <Text style={styles.nota}>{guia.nota}</Text> : null}
          {guia.correo ? (
            <PillButton
              icon="email-outline"
              label={guia.correo.etiqueta}
              onPress={() => escribirnos(guia.correo!.asunto)}
              style={styles.hazlo}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Guías cortas de «cómo hacer…», el plan B y cómo escribirnos. */
export function AyudaScreen({ navigation }: Props): JSX.Element {
  const [abierta, setAbierta] = useState<string | null>(null);
  const alternar = (id: string) => setAbierta((a) => (a === id ? null : id));
  const iniciarGuia = useGuiaStore((s) => s.iniciar);
  // La guía guiada empieza siempre desde la pantalla de inicio.
  const hazloConmigo = (id: string) => {
    iniciarGuia(id);
    navigation.navigate('Home');
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <SectionTitle icon="book-open-variant" title="Cómo hacer…" />
        {GUIAS.map((g) => (
          <GuiaPlegable
            key={g.id}
            guia={g}
            abierta={abierta === g.id}
            onToggle={() => alternar(g.id)}
            {...(GUIAS_GUIADAS.some((gg) => gg.id === g.id) ? { onHazloConmigo: () => hazloConmigo(g.id) } : {})}
          />
        ))}

        <View style={styles.seccion}>
          <SectionTitle icon="lifebuoy" title="¿No encuentras algo?" />
          <GuiaPlegable guia={PLAN_B} abierta={abierta === PLAN_B.id} onToggle={() => alternar(PLAN_B.id)} />
          <PillButton
            icon="email-outline"
            label="Escríbenos qué te falta"
            variant="primary"
            onPress={() => escribirnos('Campolivo: me falta algo en la app')}
            style={styles.boton}
          />
        </View>

        <View style={styles.seccion}>
          <SectionTitle icon="school-outline" title="Tutorial" />
          <ListRow
            icon="play-circle-outline"
            title="Ver el tutorial de nuevo"
            meta="Repasa en un minuto dónde está cada función."
            onPress={() => navigation.navigate('Onboarding')}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  flex: { flex: 1, minWidth: 0 },
  seccion: { marginTop: theme.spacing.lg },
  guia: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, marginBottom: theme.spacing.sm, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, padding: theme.spacing.md },
  titulo: { ...typography.bodyMedium, fontSize: 15, color: theme.colors.text },
  pasos: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.md, gap: theme.spacing.sm },
  paso: { flexDirection: 'row', gap: theme.spacing.sm },
  numero: {
    ...typography.label,
    width: 22,
    height: 22,
    borderRadius: 11,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 12,
    color: theme.colors.primaryText,
    backgroundColor: theme.colors.primary,
    overflow: 'hidden',
  },
  textoPaso: { ...typography.body, fontSize: 14, color: theme.colors.text, lineHeight: 20 },
  nota: { ...typography.body, fontSize: 13, color: theme.colors.textMuted, marginTop: theme.spacing.xs },
  boton: { marginTop: theme.spacing.sm },
  hazlo: { alignSelf: 'flex-start', marginBottom: theme.spacing.xs },
});
