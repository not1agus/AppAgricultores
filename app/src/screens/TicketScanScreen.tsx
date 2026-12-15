import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { ErrorBox } from '@/components/ErrorBox';
import { FormHeader } from '@/components/FormHeader';
import { PuntoGuia } from '@/components/guia/PuntoGuia';
import { IconCircle, IconName } from '@/components/IconCircle';
import { Screen } from '@/components/Screen';
import type { MainStackParamList } from '@/navigation/types';
import { uploadTicketImage } from '@/services/storage.service';
import { ticketsService } from '@/services/tickets.service';
import type { TransaccionKind } from '@/services/transacciones.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'TicketScan'>;

async function pickFromCamera(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Permiso de cámara denegado');
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
    // Ticket photos benefit from light compression only; leave no crop.
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

async function pickFromLibrary(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Permiso de galería denegado');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
    // iOS: sin esto la galería entrega las fotos del iPhone tal cual, en
    // HEIC, que ni Chrome ni el OCR del backend saben leer. "Compatible"
    // hace que iOS las transcodifique a JPEG. (La cámara ya da JPEG y
    // Android recomprime a JPEG con quality < 1.)
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

export function TicketScanScreen({ route, navigation }: Props): JSX.Element {
  const { fincaId } = route.params;
  // The user picks gasto/ingreso first; the rest of the screen stays hidden
  // until then. The ticket carries this kind so a later "promover a
  // movimiento" knows which side of the books it belongs to.
  const [kind, setKind] = useState<TransaccionKind | null>(null);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePick(source: 'camera' | 'library'): Promise<void> {
    setError(null);
    try {
      const uri =
        source === 'camera' ? await pickFromCamera() : await pickFromLibrary();
      if (uri) setLocalUri(uri);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo seleccionar la imagen');
    }
  }

  async function handleUpload(): Promise<void> {
    if (!localUri || busy || !kind) return;
    setBusy(true);
    setError(null);
    try {
      setStage('Subiendo imagen…');
      const imageUrl = await uploadTicketImage(localUri);
      setStage('Procesando OCR…');
      const ticket = await ticketsService.create({ fincaId, imageUrl, kind });
      navigation.replace('TicketDetail', { ticketId: ticket.id, fincaId });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando el ticket');
    } finally {
      setBusy(false);
      setStage(null);
    }
  }

  // Step 1: choose gasto / ingreso before anything else.
  if (kind === null) {
    return (
      <Screen>
        <FormHeader
          icon="camera-outline"
          title="Escanear ticket"
          subtitle="¿Este ticket es un gasto o un ingreso?"
        />
        <PuntoGuia id="ticket-tipo">
          <KindCard
            icon="trending-down"
            title="Gasto"
            detail="Pago a la almazara, suministros…"
            color={theme.colors.danger}
            onPress={() => setKind('gasto')}
          />
          <KindCard
            icon="trending-up"
            title="Ingreso"
            detail="Venta de aceite, liquidación…"
            color={theme.colors.primary}
            onPress={() => setKind('ingreso')}
          />
        </PuntoGuia>
      </Screen>
    );
  }

  const isGasto = kind === 'gasto';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <FormHeader
          icon="camera-outline"
          title="Escanear ticket"
          subtitle="El OCR corre en el servidor; podrás corregir los datos antes de confirmar."
        />

        <Pressable
          onPress={() => {
            // Let the user go back to the gasto/ingreso choice.
            setKind(null);
            setLocalUri(null);
          }}
          accessibilityRole="button"
          style={[styles.kindBadge, { backgroundColor: isGasto ? DANGER_SOFT : PRIMARY_SOFT }]}
        >
          <Icon
            name={isGasto ? 'trending-down' : 'trending-up'}
            size={16}
            color={isGasto ? theme.colors.danger : theme.colors.primary}
          />
          <Text style={[styles.kindBadgeText, { color: isGasto ? theme.colors.danger : theme.colors.primary }]}>
            {isGasto ? 'Gasto' : 'Ingreso'} · cambiar
          </Text>
        </Pressable>

        {localUri ? (
          <Image source={{ uri: localUri }} style={styles.preview} />
        ) : (
          <View style={styles.previewPlaceholder}>
            <IconCircle name="receipt-text-outline" size={64} />
            <Text style={styles.placeholderText}>
              Haz una foto del ticket o elígela de la galería
            </Text>
          </View>
        )}

        <PuntoGuia id="ticket-camara" style={styles.pickRow}>
          <Button
            title="Cámara"
            icon="camera-outline"
            onPress={() => void handlePick('camera')}
            variant="ghost"
            disabled={busy}
            style={styles.flex}
          />
          <Button
            title="Galería"
            icon="image-outline"
            onPress={() => void handlePick('library')}
            variant="ghost"
            disabled={busy}
            style={styles.flex}
          />
        </PuntoGuia>

        {error ? (
          <View style={styles.errorWrap}>
            <ErrorBox message={error} />
          </View>
        ) : null}
        {stage ? (
          <View style={styles.stage}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.stageText}>{stage}</Text>
          </View>
        ) : null}

        <PuntoGuia id="ticket-subir">
          <Button
            title="Subir y procesar"
            icon="cloud-upload-outline"
            onPress={() => void handleUpload()}
            loading={busy}
            disabled={!localUri}
            style={styles.submit}
          />
        </PuntoGuia>
      </ScrollView>
    </Screen>
  );
}

function KindCard({
  icon,
  title,
  detail,
  color,
  onPress,
}: {
  icon: IconName;
  title: string;
  detail: string;
  color: string;
  onPress: () => void;
}): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.kindCard, pressed && styles.pressed]}
    >
      <View style={[styles.kindIcon, { backgroundColor: color === theme.colors.danger ? DANGER_SOFT : PRIMARY_SOFT }]}>
        <Icon name={icon} size={26} color={color} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.kindTitle, { color }]}>{title}</Text>
        <Text style={styles.kindDetail}>{detail}</Text>
      </View>
      <Icon name="chevron-right" size={24} color={theme.colors.textMuted} />
    </Pressable>
  );
}

const PRIMARY_SOFT = 'rgba(62, 82, 25, 0.10)';
const DANGER_SOFT = 'rgba(178, 59, 59, 0.10)';

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },

  kindCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  kindIcon: {
    width: 52,
    height: 52,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindTitle: {
    ...typography.display,
    fontSize: 20,
  },
  kindDetail: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },

  kindBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    marginBottom: theme.spacing.md,
  },
  kindBadgeText: {
    ...typography.label,
    fontSize: 13,
  },

  preview: {
    width: '100%',
    height: 280,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    marginBottom: theme.spacing.md,
    resizeMode: 'cover',
  },
  previewPlaceholder: {
    width: '100%',
    height: 280,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  placeholderText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  pickRow: { flexDirection: 'row', gap: theme.spacing.sm },
  submit: { marginTop: theme.spacing.md },
  errorWrap: { marginTop: theme.spacing.md },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  stageText: {
    ...typography.body,
    color: theme.colors.textMuted,
  },
});
