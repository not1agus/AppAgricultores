import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FormSection } from '@/components/FormSection';
import { theme } from '@/theme';
import { typography } from '@/typography';

export interface PickerPhoto {
  key: string;
  uri: string;
  /** Foto añadida en esta edición y aún no subida. */
  isNew?: boolean;
  onRemove: () => void;
}

/** Bloque de fotos de una actividad: miniaturas con quitar + Cámara / Galería. */
export function PhotoPickerSection({
  photos,
  max,
  onPick,
  disabled = false,
  optional = true,
}: {
  photos: PickerPhoto[];
  max: number;
  onPick: (source: 'camera' | 'library') => void;
  disabled?: boolean;
  optional?: boolean;
}): JSX.Element {
  const full = photos.length >= max;
  return (
    <FormSection
      icon="camera-outline"
      title={`Fotos${optional ? ', opcional' : ''} (${photos.length}/${max})`}
    >
      {photos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbRow}
        >
          {photos.map((p) => (
            <View key={p.key} style={styles.thumbWrap}>
              <Image source={{ uri: p.uri }} style={styles.thumb} />
              {p.isNew ? (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NUEVA</Text>
                </View>
              ) : null}
              <Pressable
                onPress={p.onRemove}
                style={styles.thumbRemove}
                hitSlop={8}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel="Quitar foto"
              >
                <MaterialCommunityIcons name="close" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.pickRow}>
        <Button
          title="Cámara"
          icon="camera-outline"
          variant="ghost"
          onPress={() => onPick('camera')}
          disabled={disabled || full}
          style={styles.flex}
        />
        <Button
          title="Galería"
          icon="image-outline"
          variant="ghost"
          onPress={() => onPick('library')}
          disabled={disabled || full}
          style={styles.flex}
        />
      </View>
    </FormSection>
  );
}

const styles = StyleSheet.create({
  thumbRow: { gap: theme.spacing.sm, paddingTop: 6, paddingBottom: theme.spacing.md },
  thumbWrap: { position: 'relative' },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceLow,
  },
  newBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  newBadgeText: {
    ...typography.label,
    color: theme.colors.primaryText,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  thumbRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  flex: { flex: 1 },
});
