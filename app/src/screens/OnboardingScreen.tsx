import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import type { MainStackParamList } from '@/navigation/types';
import { useTutorialStore } from '@/store/useTutorialStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'Onboarding'>;

interface InfoSlide {
  kind: 'info';
  emoji: string;
  title: string;
  desc: string;
}

type Page = InfoSlide | { kind: 'action' };

const SLIDES: InfoSlide[] = [
  { kind: 'info', emoji: '🌿', title: 'Bienvenido a CampoLivo', desc: 'Tu cuaderno de campo digital para olivar. Gestiona fincas, parcelas y campañas desde el móvil.' },
  { kind: 'info', emoji: '🏡', title: 'Tus fincas', desc: 'Registra cada explotación con nombre, municipio y coordenadas. Añade miembros y gestiona el acceso.' },
  { kind: 'info', emoji: '🗺️', title: 'Parcelas y mapas', desc: 'Importa parcelas desde SIGPAC con su geometría real. Visualiza el polígono en mapa con un toque.' },
  { kind: 'info', emoji: '📋', title: 'Cuaderno de campo', desc: 'Registra tratamientos, riegos, podas y labores. Los plazos de seguridad fitosanitarios se notifican automáticamente.' },
  { kind: 'info', emoji: '🫒', title: 'Tickets de almazara', desc: 'Fotografía el ticket de entrega y extrae el peso y kg de aceite con OCR. Corrige los datos si hace falta.' },
  { kind: 'info', emoji: '⛅', title: 'Clima y alertas', desc: 'Previsión de 7 días y alertas meteorológicas de AEMET para cada finca. Funciona offline.' },
  { kind: 'info', emoji: '📊', title: 'Rentabilidad', desc: 'Registra ingresos y gastos por campaña y consulta el margen neto al instante.' },
];

const PAGES: Page[] = [...SLIDES, { kind: 'action' }];
const LAST_INDEX = PAGES.length - 1;

export function OnboardingScreen({ navigation }: Props): JSX.Element {
  const markCompleted = useTutorialStore((s) => s.markCompleted);
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Page>>(null);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>): void {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index && next >= 0 && next <= LAST_INDEX) setIndex(next);
  }

  function goNext(): void {
    listRef.current?.scrollToIndex({ index: Math.min(index + 1, LAST_INDEX), animated: true });
  }

  async function finish(createFinca: boolean): Promise<void> {
    if (leaving) return;
    setLeaving(true);
    await markCompleted();
    // Replayed from Settings: return to where the user was.
    if (navigation.canGoBack()) {
      if (createFinca) navigation.replace('CreateFinca', { fromOnboarding: true });
      else navigation.goBack();
      return;
    }
    // First launch: the tour is the only route, so put Home underneath.
    navigation.reset(
      createFinca
        ? {
            index: 1,
            routes: [
              { name: 'Home' },
              { name: 'CreateFinca', params: { fromOnboarding: true } },
            ],
          }
        : { index: 0, routes: [{ name: 'Home' }] },
    );
  }

  function renderPage({ item }: { item: Page }): JSX.Element {
    if (item.kind === 'action') {
      return (
        <View style={[styles.page, { width }]}>
          <Text style={styles.title}>Todo listo. ¿Empezamos?</Text>
          <Text style={styles.desc}>
            Crea tu primera finca ahora y empieza a registrar tu olivar.
          </Text>
          <View style={styles.actions}>
            <Button
              title="Crear mi primera finca"
              onPress={() => void finish(true)}
              disabled={leaving}
            />
            <View style={styles.actionGap} />
            <Button
              title="Lo haré luego"
              variant="ghost"
              onPress={() => void finish(false)}
              disabled={leaving}
            />
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.page, { width }]}>
        <View style={styles.emojiCircle}>
          <Text style={styles.emoji}>{item.emoji}</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.desc}>{item.desc}</Text>
      </View>
    );
  }

  const onActionPage = index === LAST_INDEX;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        {!onActionPage ? (
          <Pressable
            onPress={() => void finish(false)}
            disabled={leaving}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.skip}
          >
            <Text style={styles.skipText}>Saltar</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={listRef}
        data={PAGES}
        keyExtractor={(_, i) => String(i)}
        renderItem={renderPage}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {PAGES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === index ? styles.dotActive : null]}
            />
          ))}
        </View>
        {!onActionPage ? (
          <Button title="Siguiente" onPress={goNext} disabled={leaving} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    height: 56,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  skip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  skipText: {
    ...typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.textMuted,
  },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  emojiCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 36,
  },
  title: {
    ...typography.display,
    fontSize: 26,
    color: theme.colors.text,
    textAlign: 'center',
    marginTop: theme.spacing.xl,
  },
  desc: {
    ...typography.body,
    fontSize: 16,
    lineHeight: 24,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 12,
    maxWidth: 420,
  },
  actions: {
    alignSelf: 'stretch',
    marginTop: 40,
  },
  actionGap: {
    height: 12,
  },
  footer: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    minHeight: 120,
    justifyContent: 'flex-end',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: theme.spacing.lg,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e8e8e3',
  },
  dotActive: {
    backgroundColor: theme.colors.primary,
  },
});
